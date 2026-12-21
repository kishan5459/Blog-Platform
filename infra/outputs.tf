output "public_ip" {
  description = "Point the DNS A record here, and allow it in MongoDB Atlas"
  value       = aws_instance.server.public_ip
}

output "shell_command" {
  description = "Open a shell on the server (no SSH)"
  value       = "aws ssm start-session --region ${var.region} --target ${aws_instance.server.id}"
}

output "argocd_tunnel_command" {
  description = "Argo CD on http://localhost:8081 while this command runs"
  value       = "aws ssm start-session --region ${var.region} --target ${aws_instance.server.id} --document-name AWS-StartPortForwardingSession --parameters portNumber=30080,localPortNumber=8081"
}
