"""Writes the two email templates and preview copies (argv[1] = preview folder)."""
import json, os, sys
FONT = "font-family:'Segoe UI',Tahoma,Arial,sans-serif;"


PANEL = '#d3ebde'


def short(c):
    return '#' + c[1] + c[3] + c[5] if c[1] == c[2] and c[3] == c[4] and c[5] == c[6] else c


def strip(stops):
    stops = [(x, short(c)) for x, c in stops]
    if len(stops) == 2 and stops[0][1] == stops[1][1] == PANEL:
        return None
    last = len(stops) - 1
    inner = ','.join(c if i in (0, last) else f'{c} {x}px' for i, (x, c) in enumerate(stops))
    return f'<div style="height:1px;background-image:linear-gradient(90deg,{inner})"></div>'


# A 3D render of the rook, one gradient per pixel row: mail apps block SVG, and a remote picture needs a
# published site. Once there is one, an <img> can replace this block.
def picture():
    rows = [strip(r) for r in json.load(open(os.path.join(sys.argv[1], 'rook.json')))]
    while rows[0] is None: rows.pop(0)
    while rows[-1] is None: rows.pop()
    return ('<div aria-hidden="true" dir="ltr" style="width:300px;margin:0 auto;font-size:0;line-height:0;">\n'
            + '\n'.join(r or '<div style="height:1px"></div>' for r in rows) + '\n</div>')


ROOK = picture()


def board(rows):
    """A flat strip of chessboard across the card."""
    def square(dark):
        c = '#4f9f78' if dark else '#f4faf6'
        return f'<td width="10%" height="22" bgcolor="{c}" style="background-color:{c};font-size:0;line-height:0;">&nbsp;</td>'
    return '\n'.join('<tr>' + ''.join(square((r + c) % 2) for c in range(10)) + '</tr>' for r in range(rows))


def page(ar_title, ar_body, ar_note, en_title, en_body, en_note, button_ar, button_en):
    return f"""<!DOCTYPE html>
<html lang="ar">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>{en_title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f5f8;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f3f5f8" style="background-color:#f3f5f8;">
    <tr>
      <td align="center" style="padding:28px 14px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:540px;background-color:#ffffff;border:1px solid #dbe0e8;border-radius:20px;border-collapse:separate;overflow:hidden;">
          <tr>
            <td align="center" bgcolor="#d3ebde" style="background-color:#d3ebde;padding:26px 0 0;">
              <p dir="ltr" style="margin:0 0 22px;{FONT}font-size:16px;line-height:1.4;font-weight:700;color:#141922;">Opening Trainer</p>
              {ROOK}
              <table role="presentation" dir="ltr" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:6px;">{board(2)}</table>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 26px 30px;">
              <div dir="rtl" lang="ar" style="text-align:center;{FONT}">
                <h1 style="margin:0 0 10px;font-size:29px;line-height:1.4;font-weight:700;color:#141922;">{ar_title}</h1>
                <p style="margin:0;font-size:17px;line-height:1.8;color:#4a5464;">{ar_body}</p>
              </div>
              <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:26px auto;">
                <tr>
                  <td align="center" bgcolor="#0e6f42" style="background-color:#0e6f42;border-radius:14px;">
                    <a href="{{{{ .ConfirmationURL }}}}" style="display:inline-block;padding:14px 44px;{FONT}font-size:19px;line-height:1.5;font-weight:700;color:#ffffff;text-decoration:none;"><span dir="rtl" lang="ar">{button_ar}</span><br><span style="font-size:14px;font-weight:600;">{button_en}</span></a>
                  </td>
                </tr>
              </table>
              <div dir="ltr" lang="en" style="text-align:center;{FONT}">
                <h2 style="margin:0 0 6px;font-size:19px;line-height:1.4;font-weight:700;color:#141922;">{en_title}</h2>
                <p style="margin:0;font-size:15px;line-height:1.6;color:#4a5464;">{en_body}</p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 26px 24px;border-top:1px solid #dbe0e8;{FONT}font-size:13px;line-height:1.8;color:#5a6372;text-align:center;">
              <div dir="rtl" lang="ar">افتح الرابط في نفس المتصفح الذي طلبته منه. إن لم يعمل الزر، فانسخ هذا العنوان:</div>
              <div dir="ltr" lang="en">Open it in the same browser you used to request it. If the button does not work, copy this address:</div>
              <p dir="ltr" style="margin:8px 0 0;text-align:left;font-size:12px;line-height:1.6;word-break:break-all;"><a href="{{{{ .ConfirmationURL }}}}" style="color:#0e6f42;">{{{{ .ConfirmationURL }}}}</a></p>
            </td>
          </tr>
        </table>
        <div style="max-width:540px;padding:18px 12px 0;{FONT}font-size:13px;line-height:1.8;color:#5a6372;text-align:center;">
          <div dir="rtl" lang="ar">{ar_note}</div>
          <div dir="ltr" lang="en">{en_note}</div>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>
"""


mails = {
    'confirm-signup': page(
        'خطوة واحدة وتبدأ', 'أكّد بريدك الإلكتروني لتفعيل حسابك والاحتفاظ بتدريبك على كل أجهزتك.', 'إن لم تنشئ هذا الحساب، فتجاهل الرسالة.',
        'One step left', 'Confirm your email to activate your account and keep your training on all your devices.', 'If you did not create this account, ignore this email.',
        'تأكيد البريد', 'Confirm email'),
    'reset-password': page(
        'اختر كلمة مرور جديدة', 'وصلنا طلب لتغيير كلمة مرور حسابك. اضغط الزر لاختيار كلمة جديدة.', 'إن لم تطلب ذلك، فتجاهل الرسالة وستبقى كلمة مرورك كما هي.',
        'Choose a new password', 'We received a request to change your password. Use the button to choose a new one.', 'If you did not request this, ignore this email. Your password stays the same.',
        'تغيير كلمة المرور', 'Change password'),
}
os.makedirs('supabase/templates', exist_ok=True)
for name, html in mails.items():
    open(f'supabase/templates/{name}.html', 'w', encoding='utf8', newline='\n').write(html)
    url = 'https://project.supabase.co/auth/v1/verify?token=pkce_' + '0123456789abcdef' * 3 + '&amp;type=signup&amp;redirect_to=http://localhost:5173/auth/callback'
    open(f'{sys.argv[1]}/{name}.html', 'w', encoding='utf8').write(html.replace('{{ .ConfirmationURL }}', url))
