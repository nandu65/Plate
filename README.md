# Plate (offline)

Photo of food on your kitchen scale -> dish name -> type the grams -> calories. All on your phone. No account, no API, no subscription.

## Setup (once)
1. Train the model: open `train_khana.ipynb` in Google Colab (T4 GPU), follow the cells. It gives you `model.onnx` and `labels.json`.
2. Copy both files into this folder (replace `labels.json`).
3. Host the folder for free: upload it to a GitHub repo and turn on GitHub Pages, or run `python3 -m http.server` on a computer and open it from your phone on the same Wi-Fi.
4. Open the page once on your phone with internet. It saves itself. After that it works offline. In Chrome use "Add to Home screen".

## Notes
- Calories per 100 g in `foods.json` are typical averages. Edit them or add your own foods in the app.
- Dishes the model does not know (plain dal, rice, sambar, curd...) can be found with the search box.
- "Remember this photo" teaches the app your own food. It is suggested only when a new photo looks very alike.
- Your log is stored in the browser. Use Copy backup now and then.
- Check the Khana dataset licence on khana.omkar.xyz before sharing a model trained on it.
