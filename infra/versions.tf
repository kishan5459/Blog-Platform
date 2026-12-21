terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  # State in S3 with native locking. The bucket name is passed at init time:
  #   terraform init -backend-config=backend.hcl      (copy backend.hcl.example first)
  backend "s3" {}
}

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project   = "blog-platform"
      ManagedBy = "terraform"
    }
  }
}
