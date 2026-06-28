output "api_url" {
  description = "API Gateway invoke URL — set this as API_BASE_URL in mobile + web apps"
  value       = aws_apigatewayv2_stage.prod.invoke_url
}

output "lambda_function_name" {
  description = "Lambda function name"
  value       = aws_lambda_function.api.function_name
}

output "uploads_bucket_name" {
  value = aws_s3_bucket.uploads.bucket
}

output "table_name" {
  description = "DynamoDB single table name — set as TABLE_NAME secret"
  value       = aws_dynamodb_table.table.name
}
