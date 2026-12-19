# İtem alım-satım takibi (Netlify + Netlify Database)

Kullanıcı adı, e-posta ve şifreyle kayıt/giriş, şifremi unuttum, kullanıcı başına ayrı veri.
Ön yüz `public/`, API `netlify/functions/api.mjs`, veritabanı Netlify Database (Postgres).

## Canlıya alma
1. Klasörü bir GitHub deposuna yükle (`node_modules` ve `.env` yüklenmez).
2. Netlify'da **Add new site > Import an existing project** ile depoyu seç. Ayarlar `netlify.toml` içinde hazır.
3. **Site configuration > Environment variables** bölümüne `.env.example` içindeki dört değişkeni gir
   (`JWT_SECRET`, `APP_URL`, `RESEND_API_KEY`, `MAIL_FROM`). Anahtarları "secret" olarak işaretle.
4. Deploy et. `@netlify/database` paketi yüklü olduğu için Netlify veritabanını kendisi açar,
   `netlify/database/migrations/` içindeki tabloları da deploy sırasında oluşturur.
   Netlify Database yalnızca kredi tabanlı planlarda var; planını ve fiyatları Netlify panelinden kontrol et.
5. `APP_URL` değerini sitenin gerçek adresine (özel alan adı bağlarsan onu) ayarla.

## Resend (şifre sıfırlama e-postası)
resend.com'da hesap aç, bir alan adı doğrula, API anahtarı al. `MAIL_FROM` doğruladığın alan adından olmalı.
Anahtarı asla koda, GitHub'a ya da sohbete yazma; sadece Netlify ortam değişkenine gir.

## Yerelde deneme
    npm install
    npm i -g netlify-cli
    netlify dev
`netlify dev` yerel bir Postgres de başlatır; migrasyonlar için `netlify database migrations apply` çalıştır.
Yerelde `.env` dosyasına en az `JWT_SECRET` yaz.

## Notlar
- Şifreler bcrypt ile saklanır; oturum httpOnly çerezle 30 gün sürer.
- Giriş/kayıt denemeleri IP başına 15 dakikada 30, şifre sıfırlama isteği 5 ile sınırlıdır.
- Şifre değişince eski oturumlar kapanır. Kullanıcı "Hesabı sil" ile verisini silebilir.
- Kayıtta e-posta doğrulama yok. KVKK aydınlatma metni `public/kvkk.html` dosyasındadır; yayına almadan önce içindeki sarı işaretli `[...]` alanları doldur ve metni bir avukata kontrol ettir.
