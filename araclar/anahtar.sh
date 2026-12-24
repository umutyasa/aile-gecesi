#!/usr/bin/env bash
# APK imza anahtarını hazırlar (yalnız GitHub Actions içinde).
#  - APK_PAROLA gizli değeri yoksa geçici anahtar üretir: APK yalnız derleme denetimi içindir, dağıtılmaz.
#  - Varsa kalıcı anahtar kullanılır. İlk çalışmada üretilir, parolayla şifrelenip depodaki TASLAK sürüme
#    ("imza-anahtari", herkese açık değildir) konur; sonraki derlemeler oradan alır.
# Kalıcı anahtar ya da parola kaybolursa eski uygulamalar güncellenemez, yeniden kurmak gerekir.
set -euo pipefail
is="${RUNNER_TEMP:-/tmp}"
dosya="$is/aile.p12"
uret() { # $1: anahtarın parolası
  keytool -genkeypair -keystore "$dosya" -storetype PKCS12 -storepass "$1" -alias ailegecesi \
    -keyalg RSA -keysize 4096 -validity 18250 -dname "CN=Aile Gecesi, O=Umut Yasa, C=TR" 2>/dev/null
}
sifre() { openssl enc "$1" -aes-256-cbc -pbkdf2 -iter 2000000 -salt -pass env:APK_PAROLA "${@:2}"; }
if [ -z "${APK_PAROLA:-}" ]; then
  echo "::notice::APK_PAROLA tanımlı değil. Geçici anahtarla yalnız derleme denetimi yapılıyor."
  parola="$(openssl rand -hex 24)"
  kalici=0
  uret "$parola"
else
  if [ "${#APK_PAROLA}" -lt 20 ]; then echo "::error::APK_PAROLA en az 20 karakter olmalı"; exit 1; fi
  parola="$(printf 'aile-gecesi-imza:%s' "$APK_PAROLA" | sha256sum | cut -c1-48)"
  kalici=1
  taslak="$(gh api "repos/$GITHUB_REPOSITORY/releases?per_page=100" --jq '[.[] | select(.draft and .name == "imza-anahtari")][0].assets[0].id // empty')"
  if [ -n "$taslak" ]; then
    gh api -H 'Accept: application/octet-stream' "repos/$GITHUB_REPOSITORY/releases/assets/$taslak" > "$is/anahtar.enc"
    if ! sifre -d -in "$is/anahtar.enc" -out "$dosya" 2>/dev/null; then echo "::error::APK_PAROLA ilk kurulumdakiyle aynı değil"; exit 1; fi
    echo "Kalıcı anahtar taslak sürümden alındı"
  else
    uret "$parola"
    sifre -e -in "$dosya" -out "$is/anahtar.enc"
    gh release create imza-anahtari "$is/anahtar.enc" --draft --title imza-anahtari --notes "Uygulamanın şifreli imza anahtarı. SİLME: silinirse uygulama güncellenemez, herkesin yeniden kurması gerekir."
    echo "Kalıcı anahtar ilk kez üretildi ve şifreli olarak saklandı"
  fi
fi
echo "::add-mask::$parola"
{
  echo "ANAHTAR_DOSYA=$dosya"
  echo "ANAHTAR_PAROLA=$parola"
  echo "KALICI=$kalici"
} >> "$GITHUB_ENV"
