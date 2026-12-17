package server

import _ "embed"

//go:embed app.js
var appJS string

//go:embed page.css
var pageCSS string

//go:embed vendor/htmx-2.0.7.min.js
var htmxJS string

//go:embed vendor/alpine-3.15.3.min.js
var alpineJS string
