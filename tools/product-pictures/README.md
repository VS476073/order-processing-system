# Product pictures

Every picture in the shop is a 3D render. The products are built and lit by the Python scripts here, with [Blender](https://www.blender.org) as a library. No graphics card is needed.

```bash
pip install bpy pillow
python studio.py renders 900 64      # 3 views of all 12 products, about a minute each
python scene.py renders .85 80       # the desk on the front page, by day and at night
python web.py renders ../../web      # small WebP files for the website
```

To try a change quickly, render one small picture: `python studio.py renders 400 16 lamp:1`.

| File | What is in it |
| --- | --- |
| `kit.py` | Materials, basic shapes, lights and the camera |
| `products.py` | One function for each product |
| `studio.py` | The camera views for the product pages |
| `scene.py` | The desk. It also writes where the buttons on the picture go |
