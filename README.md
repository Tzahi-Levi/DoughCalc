# Dough calculator

A one-page calculator for pizza and bread dough. Set the style, how many pieces, the baker's percentages, the yeast or starter, an optional poolish or biga, and when you want to bake. It works out the grams and a timed plan backwards from the bake time, adjusts the timings (or the yeast) to your room and fridge temperatures, and keeps steps out of your quiet hours.

Each step is printed as a label you tear off as you go. Settings, progress and saved recipes stay in your browser; recipes can be exported to a file and imported on another device.

## Use it

Open `index.html` in a browser. There is no server and no build step.

## Test the maths

```sh
node tests/calc.test.js
```

## Files

- `index.html`: the page
- `app/calc.js`: presets, ingredient maths, fermentation model and timeline
- `app/app.js`: page wiring, rendering, saving, recipes
- `app/*.css`: styles
- `SPEC.md`: how everything is calculated
- `designs/`: the design rounds that led to this layout

The timings are estimates from the baker's rule that about 8 °C warmer halves fermentation time. Each step also says what the dough should look like, because the dough is the real test.

## License

MIT
