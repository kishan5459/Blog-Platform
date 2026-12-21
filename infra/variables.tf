variable "region" {
  type    = string
  default = "ap-south-1"
}

variable "name" {
  type    = string
  default = "blog-prod"
}

variable "instance_type" {
  type        = string
  description = "k3s, Argo CD, cert-manager, NGINX and the app need about 2.5 GB of memory"
  default     = "t3.medium"
}

variable "k3s_version" {
  type    = string
  default = "v1.37.4+k3s1"
}

variable "argocd_chart_version" {
  type    = string
  default = "10.20.12"
}

variable "ssm_path" {
  type        = string
  description = "Parameter Store path with the app secrets, filled by scripts/put-secrets.sh"
  default     = "/blog/prod"
}

variable "max_hours" {
  type        = number
  description = "The server terminates itself after this many hours, so a forgotten demo cannot run up a bill"
  default     = 6

  validation {
    condition     = var.max_hours >= 1 && var.max_hours <= 24
    error_message = "max_hours must be between 1 and 24."
  }
}
