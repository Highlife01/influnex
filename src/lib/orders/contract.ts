import type {
  OrderEventRecord,
  OrderRecord,
  OrderStatus,
} from "@/lib/types/domain";

const STATUS_LABELS_TR: Record<OrderStatus, string> = {
  PAYMENT_PENDING: "Ödeme / Dekont Bekleniyor",
  PAYMENT_REVIEW: "Dekont Finans İncelemesinde",
  PAID: "Ödeme Onaylandı (Emanette)",
  IN_PROGRESS: "Çekim / Prodüksiyon Aşamasında",
  CONTENT_SUBMITTED: "Taslak İçerik Teslim Edildi",
  REVISION_REQUESTED: "Revizyon Talep Edildi",
  CONTENT_APPROVED: "Taslak Onaylandı (Yayın Bekleniyor)",
  PUBLISHED: "Canlı Yayın Paylaşıldı",
  COMPLETED: "İş Birliği Tamamlandı",
  PAYOUT_PENDING: "%85 Hakediş Ödeme Kuyruğunda",
  PAYOUT_COMPLETED: "%85 Hakediş Üreticiye Ödendi",
  CANCELLED: "Sipariş İptal Edildi",
  DISPUTED: "Uyuşmazlık İncelemesinde",
  REFUND_PENDING: "İade Sürecinde",
  REFUNDED: "Markaya İade Edildi",
};

const SOURCE_LABELS_TR: Record<OrderRecord["sourceType"], string> = {
  DIRECT_SERVICE: "Doğrudan Paket Satın Alma",
  CAMPAIGN_PROPOSAL: "Kampanya Başvuru / Teklif Onayı",
  BRAND_OFFER: "Özel Marka Teklifi (Yönetici & Yayıncı Onaylı)",
};

export function escapeHtml(value: unknown): string {
  const str = String(value ?? "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/\//g, "&#x2F;");
}

function sanitizeHttpUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function formatTry(minorUnits: number): string {
  const tl = minorUnits / 100;
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(tl);
}

function formatTrDateTime(iso: string | undefined): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return escapeHtml(iso);
  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Istanbul",
  }).format(parsed);
}

export function renderOrderContractHtml(
  order: OrderRecord,
  events: OrderEventRecord[]
): string {
  const snap = order.snapshot;
  const orderCodeEsc = escapeHtml(order.orderCode);
  const brandEsc = escapeHtml(order.advertiserBrandName);
  const creatorHandleEsc = escapeHtml(
    order.creatorUsername.startsWith("@")
      ? order.creatorUsername
      : `@${order.creatorUsername}`
  );
  const serviceTitleEsc = escapeHtml(snap.serviceTitle);
  const platformEsc = escapeHtml(snap.platform);
  const usageRightsEsc = escapeHtml(snap.usageRights);
  const termsVersionEsc = escapeHtml(snap.acceptedTermsVersion || "2026.1-TR");
  const statusLabelEsc = escapeHtml(
    STATUS_LABELS_TR[order.status] || order.status
  );
  const sourceLabelEsc = escapeHtml(
    SOURCE_LABELS_TR[order.sourceType] || order.sourceType
  );
  const bankRefEsc = escapeHtml(order.bankTransactionRef || "Henüz girilmedi");
  const payoutRefEsc = escapeHtml(
    order.payoutTransactionRef || "Hakediş ödemesi tamamlandığında işlenir"
  );
  const draftNotesEsc = order.submittedContentNotes
    ? escapeHtml(order.submittedContentNotes)
    : "—";

  const safeDraftUrl = sanitizeHttpUrl(order.submittedContentUrl);
  const safeLiveUrl = sanitizeHttpUrl(order.publishedPostUrl);

  const draftLinkHtml = safeDraftUrl
    ? `<a href="${escapeHtml(safeDraftUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(safeDraftUrl)}</a>`
    : "Henüz taslak yüklenmedi";
  const liveLinkHtml = safeLiveUrl
    ? `<a href="${escapeHtml(safeLiveUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(safeLiveUrl)}</a>`
    : "Henüz canlı yayın bağlantısı girilmedi";

  const grossEsc = escapeHtml(formatTry(snap.grossAmountMinorUnits));
  const commissionEsc = escapeHtml(formatTry(snap.platformCommissionMinorUnits));
  const creatorNetEsc = escapeHtml(formatTry(snap.creatorNetPayoutMinorUnits));

  const sortedEvents = [...events].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt)
  );

  const eventRowsHtml =
    sortedEvents.length > 0
      ? sortedEvents
          .map((evt) => {
            const fromLabel = evt.previousStatus
              ? STATUS_LABELS_TR[evt.previousStatus] || evt.previousStatus
              : "BAŞLANGIÇ";
            const toLabel = STATUS_LABELS_TR[evt.newStatus] || evt.newStatus;
            const roleActor = `${evt.actorRole} (${evt.actorId})`;
            return `<tr>
              <td>${escapeHtml(formatTrDateTime(evt.createdAt))}</td>
              <td><span class="badge">${escapeHtml(fromLabel)}</span> &rarr; <span class="badge badge-strong">${escapeHtml(toLabel)}</span></td>
              <td>${escapeHtml(roleActor)}</td>
              <td>${escapeHtml(evt.reason)}</td>
            </tr>`;
          })
          .join("\n")
      : `<tr><td colspan="4" class="muted">Sipariş olay geçmişi oluşturulduğunda bu tabloda otomatik listelenir.</td></tr>`;

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>InfluNex Sözleşme — ${orderCodeEsc}</title>
  <style>
    :root {
      color-scheme: light;
      --ink: #0f172a;
      --muted: #475569;
      --border: #cbd5e1;
      --bg-soft: #f8fafc;
      --accent: #0f172a;
      --emerald: #047857;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif;
      color: var(--ink);
      background: #e2e8f0;
      font-size: 13px;
      line-height: 1.55;
    }
    .toolbar {
      max-width: 900px;
      margin: 0 auto 16px auto;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      background: #0f172a;
      color: #ffffff;
      padding: 12px 18px;
      border-radius: 10px;
    }
    .toolbar p { margin: 0; font-size: 13px; }
    .btn-print {
      border: none;
      border-radius: 8px;
      background: #10b981;
      color: #022c22;
      font-weight: 700;
      padding: 9px 16px;
      font-size: 13px;
      cursor: pointer;
    }
    .btn-print:hover { background: #34d399; }
    .sheet {
      max-width: 900px;
      margin: 0 auto;
      background: #ffffff;
      padding: 36px 40px;
      border-radius: 12px;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.1);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      border-bottom: 2px solid var(--ink);
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand-mark {
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .doc-subtitle {
      color: var(--muted);
      font-size: 12px;
      margin-top: 4px;
    }
    .meta-box {
      text-align: right;
      font-size: 12px;
    }
    .meta-box strong { font-size: 15px; display: block; }
    h2 {
      font-size: 14px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--ink);
      border-bottom: 1px solid var(--border);
      padding-bottom: 5px;
      margin: 22px 0 10px 0;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .card {
      background: var(--bg-soft);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px 14px;
    }
    .card-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      color: var(--muted);
      margin-bottom: 4px;
    }
    .card-val { font-size: 13px; font-weight: 600; word-break: break-word; }
    .finance-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      margin-top: 8px;
    }
    .finance-highlight {
      border-color: #a7f3d0;
      background: #ecfdf5;
    }
    .finance-highlight .card-val { color: var(--emerald); font-size: 15px; }
    .clause-list {
      padding-left: 18px;
      margin: 8px 0;
    }
    .clause-list li { margin-bottom: 8px; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
      font-size: 12px;
    }
    th, td {
      border: 1px solid var(--border);
      padding: 8px 10px;
      text-align: left;
      vertical-align: top;
    }
    th {
      background: var(--bg-soft);
      font-weight: 700;
      color: var(--muted);
    }
    .badge {
      display: inline-block;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 1px 6px;
      font-size: 11px;
      font-weight: 600;
    }
    .badge-strong {
      background: #ecfdf5;
      border-color: #6ee7b7;
      color: #065f46;
    }
    .muted { color: var(--muted); }
    .signatures {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
      margin-top: 26px;
    }
    .sig-box {
      border: 1px dashed var(--border);
      border-radius: 8px;
      padding: 12px;
      min-height: 86px;
    }
    .sig-box .title { font-size: 11px; font-weight: 700; color: var(--muted); text-transform: uppercase; }
    .sig-box .party { font-weight: 700; margin-top: 4px; }
    .sig-box .stamp { font-size: 11px; color: var(--emerald); margin-top: 8px; }
    @page { size: A4; margin: 14mm; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { box-shadow: none; padding: 0; border-radius: 0; max-width: 100%; }
      a { color: inherit; text-decoration: none; }
    }
    @media (max-width: 680px) {
      .grid, .finance-grid, .signatures { grid-template-columns: 1fr; }
      .header { flex-direction: column; }
      .meta-box { text-align: left; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <p><strong>Resmî Dijital İş Birliği Sözleşmesi</strong> &bull; PDF kaydetmek veya yazdırmak için sağdaki butonu kullanın.</p>
    <button type="button" class="btn-print" onclick="window.print()">PDF Olarak İndir / Yazdır</button>
  </div>

  <main class="sheet">
    <header class="header">
      <div>
        <div class="brand-mark">INFLUNEX &mdash; DİJİTAL İÇERİK VE REKLAM SÖZLEŞMESİ</div>
        <div class="doc-subtitle">Emanet Korumalı Marka &amp; İçerik Üreticisi Hizmet Mutabakatı (www.influnex.com.tr)</div>
      </div>
      <div class="meta-box">
        <strong>${orderCodeEsc}</strong>
        <div>Sözleşme Sürümü: ${termsVersionEsc}</div>
        <div>Düzenlenme: ${escapeHtml(formatTrDateTime(order.createdAt))}</div>
        <div>Son Güncelleme: ${escapeHtml(formatTrDateTime(order.updatedAt))}</div>
      </div>
    </header>

    <h2>1. Taraflar ve İşlem Özeti</h2>
    <div class="grid">
      <div class="card">
        <div class="card-label">Reklamveren (Marka / Müşteri)</div>
        <div class="card-val">${brandEsc}</div>
        <div class="muted">Hesap Kimliği: ${escapeHtml(order.advertiserId)}</div>
      </div>
      <div class="card">
        <div class="card-label">İçerik Üreticisi (Eser Sahibi / Yüklenici)</div>
        <div class="card-val">${creatorHandleEsc}</div>
        <div class="muted">Hesap Kimliği: ${escapeHtml(order.creatorId)}</div>
      </div>
      <div class="card">
        <div class="card-label">Hizmet Paketi &amp; Mecra</div>
        <div class="card-val">${serviceTitleEsc} (${platformEsc})</div>
        <div class="muted">${sourceLabelEsc}</div>
      </div>
      <div class="card">
        <div class="card-label">Mevcut Sipariş Durumu</div>
        <div class="card-val">${statusLabelEsc}</div>
        <div class="muted">Teslim Süresi: ${escapeHtml(String(snap.deliveryDays))} gün &bull; Revizyon: ${escapeHtml(String(order.revisionsUsed))}/${escapeHtml(String(snap.maxRevisions))}</div>
      </div>
    </div>

    <h2>2. Mali Şartlar ve Emanet (Escrow) Dağılımı</h2>
    <div class="finance-grid">
      <div class="card">
        <div class="card-label">Marka Toplam Ödeme Tutarı</div>
        <div class="card-val">${grossEsc}</div>
        <div class="muted">Banka Ref: ${bankRefEsc}</div>
      </div>
      <div class="card">
        <div class="card-label">InfluNex Platform Hizmet Bedeli (%15)</div>
        <div class="card-val">${commissionEsc}</div>
        <div class="muted">Emanet, doğrulama ve sözleşme yönetimi</div>
      </div>
      <div class="card finance-highlight">
        <div class="card-label">İçerik Üreticisi Net Hakedişi (%85)</div>
        <div class="card-val">${creatorNetEsc}</div>
        <div class="muted">Hakediş Ref: ${payoutRefEsc}</div>
      </div>
    </div>

    <h2>3. Kullanım Hakları, Revizyon ve Bağlantılar</h2>
    <div class="grid">
      <div class="card">
        <div class="card-label">Lisans ve Kullanım Kapsamı</div>
        <div class="card-val">${usageRightsEsc}</div>
        <div class="muted">Ücretli Reklam / Whitelisting İzni: ${snap.paidAdsReuseAllowed ? "Açık (Sözleşme kapsamında)" : "Hayır (Yalnızca organik kullanım)"}</div>
      </div>
      <div class="card">
        <div class="card-label">Ticaret Bakanlığı Reklam Beyanı</div>
        <div class="card-val">${order.sponsorDisclosureTagVerified ? "Doğrulandı (#reklam / #işbirliği)" : "Canlı yayın aşamasında zorunlu beyan"}</div>
        <div class="muted">6502 sayılı TKHK ve Ticari Reklam Yönetmeliği uyumlu</div>
      </div>
      <div class="card">
        <div class="card-label">Taslak Teslim Bağlantısı</div>
        <div class="card-val">${draftLinkHtml}</div>
        <div class="muted">Not: ${draftNotesEsc}</div>
      </div>
      <div class="card">
        <div class="card-label">Canlı Yayın Bağlantısı</div>
        <div class="card-val">${liveLinkHtml}</div>
        <div class="muted">Marka onayı sonrası %85 hakediş serbest bırakılır.</div>
      </div>
    </div>

    <h2>4. Standart Hukuki Hükümler</h2>
    <ol class="clause-list">
      <li><strong>Emanet Güvencesi ve Hakediş:</strong> Reklamveren tarafından ödenen toplam hizmet bedeli InfluNex emanet havuzunda muhafaza edilir. Canlı yayın bağlantısının teslim edilip Reklamveren tarafından tamamlandığının onaylanmasıyla birlikte %15 platform hizmet bedeli mahsup edilerek %85 net tutar üretici hakedişine aktarılır.</li>
      <li><strong>Taslak Onayı ve Revizyon Hakkı:</strong> Üretici önce taslak içeriği yükler. Reklamveren, azami <strong>${escapeHtml(String(snap.maxRevisions))} revizyon</strong> hakkı kapsamında somut düzeltme talebi iletebilir; marka briefi dışındaki kapsam dışı yeniden çekim talepleri ek anlaşmaya tabidir.</li>
      <li><strong>Ticari Reklam Şeffaflığı (#reklam / #işbirliği):</strong> Taraflar, T.C. Ticaret Bakanlığı Reklam Kurulu kılavuzları uyarınca yayımlanan içerikte görünür biçimde <code>#reklam</code>, <code>#işbirliği</code> veya <code>#sponsorlu</code> etiketlerinin bulunmasından müştereken sorumludur.</li>
      <li><strong>Yapay Zekâ ve Fikri Mülkiyet Koruması:</strong> Aksi yazılı ek protokolde belirtilmedikçe içerik üreticisinin sesi, yüzü, görüntüsü ve eser niteliğindeki ham kayıtları yapay zekâ model eğitimi, ses klonlama veya dijital ikiz oluşturma amacıyla kullanılamaz.</li>
      <li><strong>Vergi ve Faturalandırma Beyanı (7338 sayılı Kanun / GVK Mük. 20/B):</strong> Bireysel içerik üreticileri Gelir Vergisi Kanunu Mükerrer 20/B kapsamındaki Sosyal İçerik Üreticiliği istisna hesabı veya serbest meslek/şahıs/şirket faturası hükümlerine uygun hareket etmekle yükümlüdür.</li>
    </ol>

    <h2>5. Değişmez Sipariş ve Onay Denetim İzi (Audit Trail)</h2>
    <table>
      <thead>
        <tr>
          <th style="width: 19%">Tarih (TR)</th>
          <th style="width: 31%">Durum Geçişi</th>
          <th style="width: 22%">İşlem Sahibi</th>
          <th style="width: 28%">Açıklama</th>
        </tr>
      </thead>
      <tbody>
        ${eventRowsHtml}
      </tbody>
    </table>

    <section class="signatures">
      <div class="sig-box">
        <div class="title">Reklamveren Onayı</div>
        <div class="party">${brandEsc}</div>
        <div class="stamp">Elektronik Sipariş &amp; Şartlar Onayı (${termsVersionEsc})</div>
      </div>
      <div class="sig-box">
        <div class="title">İçerik Üreticisi Onayı</div>
        <div class="party">${creatorHandleEsc}</div>
        <div class="stamp">Hizmet &amp; Teslimat Mutabakatı (${termsVersionEsc})</div>
      </div>
      <div class="sig-box">
        <div class="title">Aracı Platform Kaydı</div>
        <div class="party">InfluNex Türkiye</div>
        <div class="stamp">Kayıt No: ${orderCodeEsc} &bull; ${escapeHtml(formatTrDateTime(snap.capturedAt))}</div>
      </div>
    </section>
  </main>
</body>
</html>`;
}
