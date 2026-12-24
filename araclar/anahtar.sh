#!/usr/bin/env bash
# APK imza anahtarını hazırlar (yalnız GitHub Actions içinde). Kullanım: anahtar.sh canli | onizleme
#  onizleme: deneme uygulaması ayrı kimlikle kurulur; anahtarı yalnız Actions önbelleğinde durur, kaybolması önemsizdir.
#  canli:    APK_PAROLA gizli değeri şarttır. İlk çalışmada anahtar üretilir, parolayla şifrelenip depodaki TASLAK
#            sürüme ("imza-anahtari", herkese açık değildir) konur; sonraki derlemeler oradan alır.
#            Anahtar ya da parola kaybolursa kurulu uygulamalar güncellenemez, yeniden kurmak gerekir.
set -euo pipefail
is="${RUNNER_TEMP:-/tmp}"
uret() { # $1: dosya, $2: parola
  keytool -genkeypair -keystore "$1" -storetype PKCS12 -storepass "$2" -alias ailegecesi \
    -keyalg RSA -keysize 4096 -validity 18250 -dname "CN=Aile Gecesi, O=Umut Yasa, C=TR" 2>/dev/null
}
sifre() { openssl enc "$1" -aes-256-cbc -pbkdf2 -iter 2000000 -salt -pass env:APK_PAROLA "${@:2}"; }

if [ "$1" = onizleme ]; then
  dosya="$HOME/onizleme-anahtar/deneme.p12"
  parola="onizleme-yalniz-deneme"
  mkdir -p "$(dirname "$dosya")"
  [ -f "$dosya" ] || uret "$dosya" "$parola"
else
  if [ -z "${APK_PAROLA:-}" ]; then echo "::error::APK_PAROLA gizli değeri tanımlı değil"; exit 1; fi
  if [ "${#APK_PAROLA}" -lt 20 ]; then echo "::error::APK_PAROLA en az 20 karakter olmalı"; exit 1; fi
  dosya="$is/aile.p12"
  parola="$(printf 'aile-gecesi-imza:%s' "$APK_PAROLA" | sha256sum | cut -c1-48)"
  echo "::add-mask::$parola"
  taslak="$(gh api "repos/$GITHUB_REPOSITORY/releases?per_page=100" --jq '[.[] | select(.draft and .name == "imza-anahtari")][0].assets[0].id // empty')"
  if [ -n "$taslak" ]; then
    gh api -H 'Accept: application/octet-stream' "repos/$GITHUB_REPOSITORY/releases/assets/$taslak" > "$is/anahtar.enc"
    if ! sifre -d -in "$is/anahtar.enc" -out "$dosya" 2>/dev/null; then echo "::error::APK_PAROLA ilk kurulumdakiyle aynı değil"; exit 1; fi
    echo "Kalıcı anahtar taslak sürümden alındı"
  else
    uret "$dosya" "$parola"
    sifre -e -in "$dosya" -out "$is/anahtar.enc"
    gh release create imza-anahtari "$is/anahtar.enc" --draft --title imza-anahtari --notes "Uygulamanın şifreli imza anahtarı. SİLME: silinirse uygulama güncellenemez, herkesin yeniden kurması gerekir."
    echo "Kalıcı anahtar ilk kez üretildi ve şifreli olarak saklandı"
  fi
fi
{
  echo "ANAHTAR_DOSYA=$dosya"
  echo "ANAHTAR_PAROLA=$parola"
} >> "$GITHUB_ENV"
