#!/bin/bash
# Abre AlliFocus como aplicación con la música de la pantalla de carga sonando sola.
DIR="$(cd "$(dirname "$0")" && pwd)"
OPC=(--autoplay-policy=no-user-gesture-required --user-data-dir="$HOME/.allifocus-perfil" --app="file://$DIR/index.html")
open -na "Google Chrome" --args "${OPC[@]}" 2>/dev/null || open -na "Microsoft Edge" --args "${OPC[@]}"
