<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a1a1a;max-width:560px;margin:0 auto;padding:24px">
  <p style="margin:0 0 4px;color:#666;font-size:13px">{{ store.name | escape }} · Honest Reviews</p>
  <h1 style="margin:0 0 16px;font-size:20px">New question about {{ product.name | escape }}</h1>
  <p style="margin:0 0 12px;white-space:pre-line">{{ body | escape }}</p>
  <p style="margin:0 0 20px;color:#666;font-size:14px">{{ name | default: "A shopper" | escape }}</p>
  <p style="margin:0;padding:12px 14px;background:#f5f5f4;border-radius:8px;font-size:14px">
    It shows on your store once you answer it. Open Products › Reviews › Questions in your Swell dashboard to answer or hide it.
  </p>
</div>
