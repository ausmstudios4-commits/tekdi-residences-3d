# Tekdi Residences 3D

Interactive 3D apartment tower demo by [AUSM Studios](https://ausmstudios.in/).

**Live demo:** https://ausmstudios4-commits.github.io/tekdi-residences-3d/

- Rotate a 14-floor tower and pick any floor
- Open furnished 2 BHK and 3 BHK homes, with plans and room sizes
- Step inside and walk through the rooms
- Slide the light from morning to night, like the brightness bar of a phone: sun, shadows, sky and lamps follow
- Walk around as a person: W A S D to walk, Shift to run, drag to look. Garden, pool, play area, lobby, street with moving traffic, and up the lift into any flat
- Look out at the real Narhe and Navale Bridge area of Pune, built from OpenStreetMap
- Send a WhatsApp enquiry with the flat number filled in
- One Back button that always says where it leads, and a short guide on the first visit

The project, prices and availability are fictional samples.

## Run it on your computer

```
python -m http.server 8000
```

Then open http://localhost:8000. It has no build step.

| File | What it does |
| --- | --- |
| `index.html` | Page and styles |
| `app.js` | Camera, floor picker, walkthrough, enquiry |
| `site.js` | Garden, plants, grass, pool, lobby |
| `walk.js` | Person, camera behind the shoulder, residents |
| `traffic.js` | Streets, street lamps, traffic that keeps left and stops for people on the road |
| `vehicles.js` | Cars, auto-rickshaw, scooters, bus and trucks, drawn many times |
| `materials.js` | Materials and baked light |
| `a/` | 3D models, textures and light maps |

Link straight to a place with `#floor-7`, `#flat-701`, `#walk` or `#walk-pool`. Asset credits are in `CREDITS.txt`. Map data © OpenStreetMap contributors (ODbL).
