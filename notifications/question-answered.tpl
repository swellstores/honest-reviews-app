<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a1a1a;max-width:560px;margin:0 auto;padding:24px">
  <p style="margin:0 0 4px;color:#666;font-size:13px">{{ store.name | escape }}</p>
  <h1 style="margin:0 0 20px;font-size:20px">{{ content.heading | escape }}</h1>
  <p style="margin:0 0 4px;color:#666;font-size:14px">{{ content.asked | escape }}</p>
  <p style="margin:0 0 16px;white-space:pre-line">{{ body | escape }}</p>
  <p style="margin:0 0 4px;color:#666;font-size:14px">{{ content.answer_label | escape }}</p>
  <p style="margin:0 0 20px;padding:12px 14px;background:#f5f5f4;border-radius:8px;white-space:pre-line">{{ answer.body | escape }}</p>
  {% if url != blank %}<p style="margin:0 0 20px"><a href="{{ url | escape }}#questions" style="display:inline-block;padding:10px 16px;background:#1a1a1a;color:#fff;border-radius:6px;text-decoration:none;font-size:14px">{{ content.button | escape }}</a></p>{% endif %}
  <p style="margin:24px 0 0;color:#666;font-size:12px">{{ content.footer | escape }}</p>
</div>
