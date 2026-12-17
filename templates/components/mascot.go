package components

import (
	_ "embed"
	"encoding/base64"
)

// MascotPNG is the supplied ChatGPT-generated adaptation of Renee French's Go gopher.
//
//go:embed mascot.png
var MascotPNG []byte

var mascotDataURL = "data:image/png;base64," + base64.StdEncoding.EncodeToString(MascotPNG)
