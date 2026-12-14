<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a1a1a;max-width:560px;margin:0 auto;padding:24px">
  <p style="margin:0 0 4px;color:#666;font-size:13px">{{ store.name | escape }}</p>
  <h1 style="margin:0 0 16px;font-size:20px">Hi {{ first_name | default: "there"  | escape }}, still have a minute?</h1>
  <p style="margin:0 0 20px">{{ content.intro | escape }}</p>
  {% for item in items %}{% unless item.reviewed %}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;border:1px solid #e7e5e4;border-radius:8px">
    <tr>
      {% if item.image_url != blank %}<td width="72" style="padding:12px"><img src="{{ item.image_url | escape }}" width="56" height="56" alt="" style="display:block;border-radius:6px;object-fit:cover"></td>{% endif %}
      <td style="padding:12px;font-weight:600">{{ item.name | escape }}</td>
      <td align="right" style="padding:12px"><a href="{{ item.url | escape }}" style="display:inline-block;padding:8px 14px;background:#1a1a1a;color:#fff;border-radius:6px;text-decoration:none;font-size:14px">Write a review</a></td>
    </tr>
  </table>
  {% endunless %}{% endfor %}
  <p style="margin:24px 0 0;color:#666;font-size:12px">You got this email because you ordered from {{ store.name | escape }}. <a href="{{ unsubscribe_url | escape }}" style="color:#666">Don't send me review requests</a>.</p>
</div>
