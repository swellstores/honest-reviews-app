<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a1a1a;max-width:560px;margin:0 auto;padding:24px">
  <p style="margin:0 0 4px;color:#666;font-size:13px">{{ store.name | escape }} · Honest Reviews</p>
  <h1 style="margin:0 0 16px;font-size:20px">New {{ rating }}-star review of {{ product.name | escape }}</h1>
  <p style="margin:0 0 4px;font-size:18px;color:#b7791f" aria-label="{{ rating }} out of 5 stars">{% for i in (1..5) %}{% if i <= rating %}★{% else %}☆{% endif %}{% endfor %}</p>
  {% if title %}<p style="margin:0 0 8px;font-weight:600">{{ title | escape }}</p>{% endif %}
  <p style="margin:0 0 12px;white-space:pre-line">{{ body | escape }}</p>
  <p style="margin:0 0 20px;color:#666;font-size:14px">{{ name | default: "A shopper"  | escape }}{% if verified_buyer %} · Verified buyer{% endif %}</p>
  <p style="margin:0;padding:12px 14px;background:#f5f5f4;border-radius:8px;font-size:14px">
    {% if status == "approved" %}It's published on your store.{% else %}It's waiting for your approval.{% endif %}
    Open Products › Reviews in your Swell dashboard to reply, publish or hide it.
  </p>
</div>
