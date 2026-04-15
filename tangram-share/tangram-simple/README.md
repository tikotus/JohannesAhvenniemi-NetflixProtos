# Tangram Simple
A tangram implementation


Clean (needed after building for local run to work):
rm -rf .parcel-cache/
rm -rf dist
cp -r raw dist

Run locally:
npx parcel src/index.html

Build with correct root (needed when distributed):
npx parcel build src/index.html --public-url '.'