{%- assign why_key = "reason_" | append: rejected_reason -%}
{%- assign why = content[why_key] -%}
{%- if why == blank -%}{%- assign why = content.reason_other -%}{%- endif -%}
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a1a1a;max-width:560px;margin:0 auto;padding:24px">
  <p style="margin:0 0 4px;color:#666;font-size:13px">{{ store.name | escape }}</p>
  <h1 style="margin:0 0 16px;font-size:20px">{{ content.heading | escape }}</h1>
  <p style="margin:0 0 12px">{{ content.message | escape }} {{ why | escape }}</p>
  <p style="margin:0 0 12px">{{ content.closing | escape }}</p>
  <p style="margin:0;color:#666;font-size:14px">— {{ store.name | escape }}</p>
</div>
