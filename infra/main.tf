# One EC2 server running k3s. Everything inside the cluster is installed by Argo CD from Git.

data "aws_caller_identity" "current" {}

# Latest Amazon Linux 2023, which includes the SSM agent and the AWS CLI
data "aws_ssm_parameter" "ami" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64"
}

# --- Network: one public subnet, no NAT gateway -------------------------------

resource "aws_vpc" "this" {
  #checkov:skip=CKV2_AWS_11:Flow logs add CloudWatch cost; not needed for a demo
  cidr_block           = "10.20.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = { Name = var.name }
}

resource "aws_internet_gateway" "this" {
  vpc_id = aws_vpc.this.id

  tags = { Name = var.name }
}

resource "aws_subnet" "public" {
  vpc_id            = aws_vpc.this.id
  cidr_block        = "10.20.1.0/24"
  availability_zone = "${var.region}a"

  tags = { Name = "${var.name}-public" }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.this.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.this.id
  }

  tags = { Name = "${var.name}-public" }
}

resource "aws_route_table_association" "public" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}

# Lock down the default security group (no rules at all)
resource "aws_default_security_group" "default" {
  vpc_id = aws_vpc.this.id
}

# --- Firewall: only HTTP and HTTPS in. No SSH and no Kubernetes API -----------

resource "aws_security_group" "server" {
  name_prefix = "${var.name}-"
  description = "Web traffic in, required services out"
  vpc_id      = aws_vpc.this.id

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_vpc_security_group_ingress_rule" "web" {
  #checkov:skip=CKV_AWS_260:Port 80 is needed for the Let's Encrypt check and the redirect to HTTPS
  for_each = { http = 80, https = 443 }

  security_group_id = aws_security_group.server.id
  description       = "Public ${each.key}"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = each.value
  to_port           = each.value
}

resource "aws_vpc_security_group_egress_rule" "out" {
  for_each = {
    http    = { from = 80, to = 80 } # package mirrors and the certificate self-check
    https   = { from = 443, to = 443 }
    mongodb = { from = 27015, to = 27017 } # Atlas
    redis   = { from = 6379, to = 6379 }   # Upstash
  }

  security_group_id = aws_security_group.server.id
  description       = "Outbound ${each.key}"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = each.value.from
  to_port           = each.value.to
}

# --- Permissions: Session Manager access and reading this app's secrets -------

data "aws_iam_policy_document" "assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

data "aws_iam_policy_document" "secrets" {
  statement {
    sid     = "ReadAppSecrets"
    actions = ["ssm:GetParametersByPath"]
    resources = [
      "arn:aws:ssm:${var.region}:${data.aws_caller_identity.current.account_id}:parameter${var.ssm_path}",
      "arn:aws:ssm:${var.region}:${data.aws_caller_identity.current.account_id}:parameter${var.ssm_path}/*",
    ]
  }
}

resource "aws_iam_role" "server" {
  name               = "${var.name}-server"
  assume_role_policy = data.aws_iam_policy_document.assume.json
}

resource "aws_iam_role_policy_attachment" "session_manager" {
  role       = aws_iam_role.server.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_role_policy" "secrets" {
  name   = "read-app-secrets"
  role   = aws_iam_role.server.id
  policy = data.aws_iam_policy_document.secrets.json
}

resource "aws_iam_instance_profile" "server" {
  name = "${var.name}-server"
  role = aws_iam_role.server.name
}

# --- Server -------------------------------------------------------------------

resource "aws_instance" "server" {
  #checkov:skip=CKV_AWS_88:The server is public on purpose; a load balancer would double the cost
  #checkov:skip=CKV_AWS_126:Detailed monitoring adds cost; not needed for a demo
  ami                                  = data.aws_ssm_parameter.ami.insecure_value
  instance_type                        = var.instance_type
  subnet_id                            = aws_subnet.public.id
  vpc_security_group_ids               = [aws_security_group.server.id]
  associate_public_ip_address          = true # NOSONAR: public web server, only ports 80 and 443 are open
  iam_instance_profile                 = aws_iam_instance_profile.server.name
  ebs_optimized                        = true
  instance_initiated_shutdown_behavior = "terminate" # used by the max_hours timer

  # Pods are one network hop further away, so they cannot use the server's AWS permissions
  metadata_options {
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = 20
    encrypted   = true
  }

  user_data_replace_on_change = true
  user_data = templatefile("${path.module}/templates/user-data.sh.tftpl", {
    region      = var.region
    ssm_path    = var.ssm_path
    k3s_version = var.k3s_version
    max_minutes = var.max_hours * 60
    root_app    = file("${path.module}/../deploy/argocd/root.yaml")
    argocd_chart = templatefile("${path.module}/templates/argocd-chart.yaml.tftpl", {
      version = var.argocd_chart_version
      values  = file("${path.module}/../deploy/argocd/values.yaml")
    })
  })

  tags = { Name = var.name }

  lifecycle {
    ignore_changes = [ami] # a new Amazon Linux release must not replace a running server
  }

  depends_on = [
    aws_route_table_association.public,
    aws_iam_role_policy.secrets,
    aws_iam_role_policy_attachment.session_manager,
  ]
}
