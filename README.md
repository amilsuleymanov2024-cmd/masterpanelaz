# MASTER PANEL AZ

Bu, MASTER PANEL AZ üçün ilkin Node.js/Express layihəsidir. Hələ canlı GoUpSocial API-si ilə yoxlanmayıb və istehsal istifadəsinə hazır deyil.

## Başlatmaq
1. Node.js 20+ quraşdırın.
2. `npm install` işlədin.
3. `.env.example` faylını `.env` adı ilə kopyalayın və dəyərləri doldurun.
4. `npm start` işlədin.
5. `http://localhost:3000` ünvanını açın.

## Vacib təhlükəsizlik qeydləri
- GoUpSocial API açarını GitHub-a və ya brauzer koduna yazmayın; yalnız serverdə `.env` daxilində saxlayın.
- `USD_TO_AZN=1.70` nümunə parametridir, real məzənnə ilə əvəz edilməlidir.
- `action=services` əməliyyatının provayder tərəfindən dəstəkləndiyini API sənədlərindən təsdiqləyin.
- Real ödəniş inteqrasiyası yoxdur. Balansın əl ilə idarəsi üçün admin API-si nümunəsi var.
- Canlı istifadədən əvvəl CSRF müdafiəsi, davamlı sessiya yaddaşı, davamlı verilənlər bazası, HTTPS, ehtiyat nüsxələr, audit jurnalı və admin 2FA əlavə edilməlidir.
- Pulsuz hostinqdə verilənlər bazası itməməsi üçün persistent disk/DB tələb olunur.
