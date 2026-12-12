# Plan: live crowd reports from visitors

Status: **PLAN ONLY, awaiting user decision** (2026-12-12). Rules are in SPEC §8c and DECISIONS D19. Nothing installed. Research items are **UNVERIFIED** unless a source is named.

## 1. People-counting models (laptop CPU, Python)

| Model | Type | Licence (code / weights) | Public hackathon repo OK? | Crowded scenes | Install size |
|---|---|---|---|---|---|
| **torchvision Faster R-CNN MobileNetV3-FPN** (COCO) | Person detector (boxes) | Code **BSD-3**. Weights: torchvision warns that pretrained weights may carry training-data terms (COCO annotations CC BY 4.0; images under individual Flickr terms). No explicit weight licence found | Likely yes, with credits; weight terms **unclear** | Detectors **undercount dense crowds** (occlusion). COCO box mAP 32.8 (all classes, not crowd-specific) | unknown (PyTorch CPU wheel is large; not measured) |
| **MediaPipe Object Detector, EfficientDet-Lite0** (COCO) | Person detector | Apache-2.0 per **third-party** listings (Hugging Face LiteRT community, Roboflow); official model card not confirmed | Likely yes, if Apache-2.0 is confirmed | Lightweight, so weaker on small or occluded people (unverified) | unknown (small .tflite, ~MBs; pip package size unknown) |
| **Ultralytics YOLO11n** (COCO) | Person detector | **AGPL-3.0** for code **and** trained weights (Ultralytics licence page) | ⚠️ **Restricted:** AGPL's network clause means a served app using it must release its source under AGPL. A public repo may satisfy this only if **our whole repo is AGPL-compatible**. Your call | Better than the two above in general (unverified for crowds) | unknown |
| **LWCC** (wraps CSRNet, DM-Count, Bayesian, SFANet) | Density-map counting (built for crowds) | Library **MIT**. Weights trained on **ShanghaiTech / UCF-QNRF**, whose terms are **unknown / reportedly research-only**. DM-Count code MIT (third-party note) | ⚠️ **Restricted / unknown** because of the dataset terms | Best fit for dense crowds | unknown |

**Recommendation (for your decision):** torchvision Faster R-CNN MobileNetV3 (or MediaPipe once the Apache-2.0 card is confirmed), with honest UI copy: "counts are approximate and undercount dense crowds". Avoid YOLO (AGPL) and LWCC weights (dataset terms) unless you accept those terms.

## 2. Credits to add to `docs/SOURCES.md` once chosen
- Model + weights name, version, licence, URL (e.g. torchvision BSD-3; or MediaPipe/EfficientDet Apache-2.0).
- Training dataset credit: **COCO** (annotations CC BY 4.0) for COCO-trained weights.
- Each sample image: title, author, original URL, licence (CC BY 2.0 for Open Images), and "counts from Open Images annotations".
- Fonts (OFL) and TTS voice/engine, from the audio plan.

## 3. Sample images with known people counts
**Not yet selected: I couldn't name six specific images honestly from search alone.** Proposed source:
- **Open Images V7**: images CC BY 2.0 (from Flickr), annotations CC BY 4.0 (Open Images README). The dataset itself says it makes no warranty on each image's licence, so **verify each image's licence individually**.
- Method: pick 6 images with the `Person` class and 2 / 5 / 10 / 20 / 40 / 80 boxes, excluding `IsGroupOf` boxes, which cover several people and make counts approximate. Record image ID, author, Flickr URL, licence and count.
- Needs: downloading the annotation CSV (size unknown). **Ask first.**
- Not suitable: ShanghaiTech, UCF-QNRF, JHU-Crowd, CrowdHuman (research / non-commercial terms, reported or unknown).

## 4. API (proposal)

`GET /api/v1/crowd-reports/nonce?attractionId=…` → `{ nonce, expiresAt }`: short-lived (60 s), single-use. Requested when the camera opens, so a capture is tied to a live session. **This doesn't prove the photo is live;** it only raises the bar.

`POST /api/v1/attractions/{id}/crowd-reports` (multipart, rate-limited)
- Fields: `image` (JPEG, ≤ 2 MB, ≤ 1600 px long side), `nonce`, `lat`, `lng`, `accuracyM`; header `X-Holder-Id`.
- Server steps:
  1. Validate input and nonce.
  2. Geofence: distance to the attraction ≤ radius (default 500 m, generous because our coordinates are ILLUSTRATIVE). Then **discard lat/lng**; logs say only `geofence=pass|fail`.
  3. Rate limit and duplicate check.
  4. Count people in memory, then **delete the image bytes**.
  5. Compute level vs the per-place baseline, plus confidence.
  6. One transaction: insert `crowd_reports` row + outbox row.
- Responses:
  - `202 { reportId, count, estimatedLevel, confidence, expiresAt }`
  - `422 TOO_FAR | BAD_IMAGE | NONCE_INVALID`
  - `409 DUPLICATE`
  - `429 RATE_LIMITED`

Stored row (Postgres `crowd_reports`): `report_id (random UUID, not linked to holder), attraction_id, count, estimated_level, received_at (server time), confidence`, plus **`simulated` (bool)**. ⚠️ `simulated` is one field beyond your list, needed for the "label simulated vs real" rule. Please confirm.

## 5. Event schema
Topic **`crowd.reports`**, key `attractionId` (same partitioning as `gate.scans`, FIFO per attraction):
```json
{
  "eventId": "uuid",
  "eventType": "CrowdReportAccepted",
  "version": 1,
  "attractionId": "napier-museum",
  "reportId": "uuid",
  "count": 23,
  "estimatedLevel": "amber",
  "confidence": "low",
  "receivedAt": "2026-12-12T10:15:00Z",
  "modelVersion": "tbd",
  "simulated": false
}
```
No image, no location, no holder id. The occupancy worker consumes both `gate.scans` and `crowd.reports` (idempotent by `eventId`).

**Fusion in the worker:**
- Report weight = confidence weight × (1 − age / 45 min). Reports older than 45 min are dropped.
- With ≥ 3 reports, outliers are dropped (median absolute deviation).
- Report ratio = weighted median of `count / baseline[attraction]`.
- Combined ratio = gate ratio blended with report ratio (default 70 / 30, configurable; reports-only if no gate data).
- The **same hysteresis** thresholds apply.

**Confidence:** low (1 report, or low model score), medium (2–3 consistent), high (≥ 4 consistent within 20 min).

## 6. Screen (Crowd & Map MFE, attraction detail)
- **"Report crowd"** button on the attraction detail. Only enabled when online.
- **Privacy note first** (before the camera opens): "We count people on our server and delete the photo straight away. No photos or faces are stored or shared. We check you're near this place, then discard your location." Buttons: **Open camera** / Not now.
- **Camera view:** live camera only (no gallery picker), a capture button, a retake option, and an a11y label on every control. Camera library: **TBD, verify** (e.g. `expo-camera`; web support unknown).
- **Result card:** "About 23 people • Busy • Confidence: low • 1 of 3 recent reports • Expires in 45 min". "Simulated" chip if simulated.
- **States:** permission denied (explain + settings link), too far, rate limited, duplicate, offline (no queueing, since a stale photo is useless), server error.
- **Elsewhere:** crowd badges show "Gate scans + N visitor reports (confidence)" or **"No recent reports"**.
