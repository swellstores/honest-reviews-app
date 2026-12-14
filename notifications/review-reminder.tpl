<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a1a1a;max-width:560px;margin:0 auto;padding:24px">
  <p style="margin:0 0 4px;color:#666;font-size:13px">{{ store.name | escape }}</p>
  <h1 style="margin:0 0 16px;font-size:20px">{{ content.heading | escape }}</h1>
  <p style="margin:0 0 20px">{{ content.intro | escape }}</p>
  {% for item in items %}{% unless item.reviewed %}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;border:1px solid #e7e5e4;border-radius:8px">
    <tr>
      {% if item.image_url != blank %}<td width="56" valign="top" style="padding:12px 0 12px 12px"><img src="{{ item.image_url | escape }}" width="56" height="56" alt="" style="display:block;border-radius:6px;object-fit:cover"></td>{% endif %}
      <td valign="top" style="padding:12px">
        <div style="font-weight:600">{{ item.name | escape }}</div>
        {%- assign rate_url = item.url | remove: "#write-review" %}
        <div style="margin-top:6px;font-size:24px;line-height:1;white-space:nowrap">{% for n in (1..5) %}{% assign star_title = content.star_title | replace: "{n}", n %}<a href="{{ rate_url | escape }}&amp;rating={{ n }}#write-review" title="{{ star_title | escape }}" aria-label="{{ star_title | escape }}" style="color:#f5a623;text-decoration:none">&#9733;</a>{% endfor %}</div>
        <div style="margin-top:8px;font-size:14px"><a href="{{ item.url | escape }}" style="color:#1a1a1a">{{ content.button | escape }}</a></div>
      </td>
    </tr>
  </table>
  {% endunless %}{% endfor %}
  <p style="margin:24px 0 0;color:#666;font-size:12px">{{ content.footer | escape }} <a href="{{ unsubscribe_url | escape }}" style="color:#666">{{ content.unsubscribe | escape }}</a></p>
</div>
