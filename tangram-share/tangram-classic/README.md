# Tangram Classic
A tangram implementation

Clean (needed after building for local run):
rm -rf .parcel-cache/
rm -rf dist
cp -r raw dist

Run:
npx parcel src/index.html

Build with correct root:
npx parcel build src/index.html --public-url '.'
