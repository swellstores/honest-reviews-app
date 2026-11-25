{%- case rejected_reason -%}
  {%- when "spam" -%}{%- assign why = "it looks like spam or wasn't written by a real customer" -%}
  {%- when "abusive" -%}{%- assign why = "it contains abusive, harassing or obscene language" -%}
  {%- when "private_info" -%}{%- assign why = "it includes someone's personal information" -%}
  {%- when "unrelated" -%}{%- assign why = "it isn't about the product" -%}
  {%- when "illegal" -%}{%- assign why = "it contains content we can't publish by law" -%}
  {%- when "trade_secret" -%}{%- assign why = "it includes confidential business information" -%}
  {%- else -%}{%- assign why = "it doesn't meet our review rules" -%}
{%- endcase -%}
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a1a1a;max-width:560px;margin:0 auto;padding:24px">
  <p style="margin:0 0 4px;color:#666;font-size:13px">{{ store.name | escape }}</p>
  <h1 style="margin:0 0 16px;font-size:20px">About your review of {{ product.name | escape }}</h1>
  <p style="margin:0 0 12px">Hi {{ name | default: "there"  | escape }}, thank you for your review{% if title %} "{{ title | escape }}"{% endif %}. We couldn't publish it because {{ why }}.</p>
  <p style="margin:0 0 12px">We never hide reviews because of their rating. You're welcome to write a new review without that part. Reply to this email if you have questions.</p>
  <p style="margin:0;color:#666;font-size:14px">— {{ store.name | escape }}</p>
</div>
