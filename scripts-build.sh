#!/bin/sh
set -eu
mkdir -p dist/samples
cp index.html core.js codec.js encoder-client.js encoder-worker.js geometry.js render.js app.js tutorial.js tutorial.css dist/
cp samples/*.jpg dist/samples/
printf '' > dist/.nojekyll
