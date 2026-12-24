# Tekdi Residences 3D

Interactive 3D apartment tower demo by [AUSM Studios](https://ausmstudios.in/).

**Live demo:** https://ausmstudios4-commits.github.io/tekdi-residences-3d/

- Rotate a 14-floor tower and pick any floor
- Open furnished 2 BHK and 3 BHK homes, with plans and room sizes
- Step inside and walk through the rooms, by day or evening
- Look out at the real Narhe and Navale Bridge area of Pune, built from OpenStreetMap
- Send a WhatsApp enquiry with the flat number filled in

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
| `materials.js` | Materials and baked light |
| `a/` | 3D models, textures and light maps |

Link straight to a place with `#floor-7` or `#flat-701`. Asset credits are in `CREDITS.txt`. Map data © OpenStreetMap contributors (ODbL).
