{{/* Labels for one component. Usage: include "blog.labels" (list . "backend") */}}
{{- define "blog.selector" -}}
app.kubernetes.io/name: blog
app.kubernetes.io/instance: {{ (index . 0).Release.Name }}
app.kubernetes.io/component: {{ index . 1 }}
{{- end }}

{{- define "blog.labels" -}}
{{ include "blog.selector" . }}
app.kubernetes.io/part-of: blog
app.kubernetes.io/managed-by: {{ (index . 0).Release.Service }}
{{- end }}

{{- define "blog.image" -}}
{{- $root := index . 0 -}}
{{ $root.Values.image.registry }}/blog-{{ index . 1 }}:{{ required "image.tag is required" $root.Values.image.tag }}
{{- end }}

{{/* Pod settings shared by every workload: non-root, no API token, private registry */}}
{{- define "blog.podDefaults" -}}
automountServiceAccountToken: false
{{- with .Values.image.pullSecret }}
imagePullSecrets:
  - name: {{ . }}
{{- end }}
{{- end }}

{{- define "blog.containerSecurity" -}}
allowPrivilegeEscalation: false
readOnlyRootFilesystem: true
capabilities:
  drop: [ALL]
{{- end }}
