# Extension Icons

Generate PNG icons from the SVG:

```bash
# Using ImageMagick
for size in 16 32 48 128; do
  convert -background none -resize ${size}x${size} icon.svg icon${size}.png
done

# Or using Inkscape
for size in 16 32 48 128; do
  inkscape -w $size -h $size icon.svg -o icon${size}.png
done
```

Or create the PNG files manually from the icon.svg file.
