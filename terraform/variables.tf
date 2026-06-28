variable "project_name" {
  type    = string
  default = "royaleros"
}

variable "aws_region" {
  type    = string
  default = "us-east-1"
}

variable "lambda_zip" {
  description = "Path to the built Lambda zip (created by CI)"
  type        = string
  default     = "../dist/function.zip"
}

variable "jwt_secret" {
  description = "HS256 signing secret for JWT tokens"
  type        = string
  sensitive   = true
}

variable "uploads_cdn_url" {
  description = "Base URL for serving uploaded files (CloudFront URL of the uploads bucket)"
  type        = string
  default     = ""
}

locals {
  prefix = "${var.project_name}-api"
}
