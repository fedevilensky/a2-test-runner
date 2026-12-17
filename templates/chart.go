package templates

import _ "embed"

// Chart.js 4.4.7, distributed under the MIT license; see vendor/CHARTJS-LICENSE.md.
//
//go:embed vendor/chart.umd.min.js
var chartJS string

// chartScript is a trusted, pinned distribution embedded into standalone reports.
var chartScript = "<script>" + chartJS + "</script>"
