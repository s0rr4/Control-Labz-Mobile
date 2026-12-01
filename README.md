# Mobile — Control de Laboratorios UTR

Aplicación React Native con Expo que consume exactamente la misma API REST que la versión web.

## Instalación

```bash
npm ci
npx expo start
```

Ejecuta los comandos desde la raíz de este repositorio. Si `.env` todavía no existe, créalo copiando `.env.example`; después configura `EXPO_PUBLIC_API_URL` y `EXPO_PUBLIC_API_APP_TOKEN`. Para el proyecto C2, usa el token de `seed-output-equipo-c2.json`; no lo agregues al repositorio. La app inicia en modo API (`EXPO_PUBLIC_DEMO_AUTH=false`). Si necesitas consumir una API local, cambia la URL a `http://10.0.2.2:3000` en el emulador Android o a la IP LAN del equipo en un dispositivo físico.

## APK local

```bash
npx expo prebuild --platform android
cd android
gradlew.bat assembleRelease
```
