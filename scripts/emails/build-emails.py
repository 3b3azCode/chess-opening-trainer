"""Writes the two email templates and preview copies (argv[1] = preview folder)."""
import json, os, sys
FONT = "font-family:'Segoe UI',Tahoma,Arial,sans-serif;"


PANEL = '#eaf5ef'


def short(c):
    return '#' + c[1] + c[3] + c[5] if c[1] == c[2] and c[3] == c[4] and c[5] == c[6] else c


def strip(stops):
    stops = [(x, short(c)) for x, c in stops]
    if len(stops) == 2 and stops[0][1] == stops[1][1] == PANEL:
        return None
    last = len(stops) - 1
    inner = ','.join(c if i in (0, last) else f'{c} {x}px' for i, (x, c) in enumerate(stops))
    return f'<div style="height:1px;background:linear-gradient(90deg,{inner})"></div>'


# A 3D render of the rook, one gradient per pixel row: mail apps block SVG, and a remote picture needs a
# published site. Once there is one, an <img> can replace this block.
def picture():
    rows = [strip(r) for r in json.load(open(os.path.join(sys.argv[1], 'rook.json')))]
    while rows[0] is None: rows.pop(0)
    while rows[-1] is None: rows.pop()
    return ('<div aria-hidden="true" dir="ltr" style="width:290px;margin:0 auto;font-size:0;line-height:0;">\n'
            + '\n'.join(r or '<div style="height:1px"></div>' for r in rows) + '\n</div>')


ROOK = picture()


def page(ar_title, ar_body, ar_note, en_title, en_body, en_note, button_ar, button_en):
    return f"""<!DOCTYPE html>
<html lang="ar">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>{en_title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f7f5;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f7f5" style="background-color:#f4f7f5;">
    <tr>
      <td align="center" style="padding:28px 14px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:540px;background-color:#ffffff;border:1px solid #dfe6e2;border-radius:24px;border-collapse:separate;">
          <tr>
            <td style="padding:10px 10px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" bgcolor="{PANEL}" style="background-color:{PANEL};border-radius:16px;padding:22px 0 26px;">
                    <p dir="ltr" style="margin:0 0 14px;{FONT}font-size:16px;line-height:1.4;font-weight:700;color:#0e6f42;">Opening Trainer</p>
{ROOK}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 28px 34px;text-align:center;{FONT}">
              <h1 dir="rtl" lang="ar" style="margin:0 0 10px;font-size:27px;line-height:1.4;font-weight:700;color:#10261b;">{ar_title}</h1>
              <p dir="rtl" lang="ar" style="margin:0 auto;max-width:380px;font-size:17px;line-height:1.8;color:#44544c;">{ar_body}</p>
              <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:26px auto 28px;">
                <tr>
                  <td align="center" bgcolor="#0e6f42" style="background-color:#0e6f42;border-radius:999px;">
                    <a href="{{{{ .ConfirmationURL }}}}" style="display:inline-block;padding:13px 52px 14px;{FONT}font-size:18px;line-height:1.5;font-weight:700;color:#ffffff;text-decoration:none;"><span dir="rtl" lang="ar">{button_ar}</span><br><span lang="en" style="font-size:14px;font-weight:600;">{button_en}</span></a>
                  </td>
                </tr>
              </table>
              <h2 dir="ltr" lang="en" style="margin:0 0 4px;font-size:18px;line-height:1.4;font-weight:700;color:#10261b;">{en_title}</h2>
              <p dir="ltr" lang="en" style="margin:0 auto;max-width:380px;font-size:15px;line-height:1.6;color:#44544c;">{en_body}</p>
            </td>
          </tr>
        </table>
        <div style="max-width:480px;margin:0 auto;padding:22px 10px 0;{FONT}font-size:13px;line-height:1.8;color:#56665e;text-align:center;">
          <div dir="rtl" lang="ar">{ar_note}<br>افتح الرابط في نفس المتصفح الذي طلبته منه. إن لم يعمل الزر، فانسخ العنوان بالأسفل.</div>
          <div dir="ltr" lang="en" style="padding-top:8px;">{en_note}<br>Open the link in the browser you used to request it. If the button does not work, copy the address below.</div>
          <p dir="ltr" style="margin:10px 0 0;font-size:12px;line-height:1.6;word-break:break-all;"><a href="{{{{ .ConfirmationURL }}}}" style="color:#0e6f42;">{{{{ .ConfirmationURL }}}}</a></p>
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
