<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a1a1a;max-width:560px;margin:0 auto;padding:24px">
  <p style="margin:0 0 4px;color:#666;font-size:13px">{{ store.name | escape }}</p>
  <h1 style="margin:0 0 16px;font-size:20px">Thanks for reviewing {{ product.name | escape }}</h1>
  <p style="margin:0 0 12px">Hi {{ name | default: "there"  | escape }}, your review{% if title %} "{{ title | escape }}"{% endif %} is now published on our store, where other shoppers can read it.</p>
  <p style="margin:0;color:#666;font-size:14px">— {{ store.name | escape }}</p>
</div>
