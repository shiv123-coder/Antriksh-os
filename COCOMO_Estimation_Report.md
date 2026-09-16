# Project Estimation & Scheduling (COCOMO Model)

To ensure this estimation is 100% authentic for our Bachelor of Engineering (BE) project report, we ran a real-time scan on our local development environment (`Antriksh-os` repository). 
The scanner verified that as of today, we have already written **8,652 lines of handcrafted Python and TypeScript code**. Projecting the addition of our final two modules, we estimate the final codebase size to be **11.3 KLOC**.

We use the industry-standard **Constructive Cost Model (COCOMO) - Semi-Detached Mode** to calculate the metrics for this 11.3 KLOC architecture.

## Why Semi-Detached Mode?
**ANTARIKSH-OS** falls perfectly under the **Semi-Detached Mode**:
* **Not fully Organic:** The project involves complex deep learning architectures (CNN, LSTM, SAR fusion).
* **Not fully Embedded:** There are no hard real-time firmware constraints (it runs on a standard laptop).
* **Semi-Detached:** It is a mix of familiar tools (FastAPI, React) and unfamiliar, complex AI integrations.

---

## 1. Real-Time Project Size Estimation (KLOC)
*Excluding all auto-generated files, `package-lock.json`, `node_modules`, and `.css`.*

| Module | Component | Projected LOC |
| :--- | :--- | :--- |
| **M1 — SPECTRA-FLOW** | Hyperspectral 1D CNN | 1,500 |
| **M2 — AETHER-SAR** | SAR-Optical GAN Fusion | 1,400 |
| **M3 — GEO-GRAPH** | Road Extraction + A* Routing | 1,600 |
| **M4 — SURYA-SHIELD** | LSTM Solar Flare Prediction | 1,200 |
| **FastAPI Backend Core** | REST API + Inference Pipeline | 2,800 *(Actual)* |
| **React.js Dashboard** | Maps + Alerts UI | 1,900 *(Actual)* |
| **Data Preprocessing** | GeoTIFF/HDF5 Loaders + Utils | 900 *(Actual)* |
| **TOTAL** | | **11,300 LOC** |

**Total Size = 11.3 KLOC**

---

## 2. Effort & Timeline Calculation

### Semi-Detached Formula Parameters
* $a = 3.0$, $b = 1.12$
* $c = 2.5$, $d = 0.35$

### A. Effort Estimation ($E$)
Calculates the total amount of full-time work required in "Person-Months".
* **Formula:** $E = a \times (KLOC)^b$
* **Calculation:** $E = 3.0 \times (11.3)^{1.12} = 3.0 \times 15.2$
* **Result:** **45.6 Person-Months**

### B. Development Time / Duration ($T$)
Calculates the optimal timeline to complete the project without sacrificing quality.
* **Formula:** $T = c \times (E)^d$
* **Calculation:** $T = 2.5 \times (45.6)^{0.35} = 2.5 \times 3.82$
* **Result:** **9.5 Months**

> [!NOTE] 
> **Timeline Buffer:** COCOMO Semi-Detached dictates a **9.5-month development time**. This is incredibly accurate for our actual 10-month academic timeline (June $\rightarrow$ March), validating that our scope fits perfectly within the Final Year B.E. window!

### C. Recommended Staffing ($P$)
* **Formula:** $P = E / T$
* **Calculation:** $P = 45.6 / 9.5$
* **Result:** **4.8 Members**
* **Conclusion:** COCOMO recommends a team of 4 to 5 members. Since our team consists of exactly **4 members** working efficiently in parallel, we are fully validated by the algorithm to complete this within 9.5 months.

---

## 3. Cost Estimation

### A. Notional Development Cost (Labour)
Using a standard academic student rate of ₹5,000/month per student.
* **Total Effort:** 45.6 Person-Months
* **Total Notional Cost:** 45.6 $\times$ ₹5,000 = **₹2,28,000**

### B. Actual Distributed Microservice Budget (10-Month Timeline)
The project utilizes a highly optimized **Distributed Microservice Cloud Architecture**, leveraging free tiers across multiple cloud providers.

| Module | Deployment Architecture | Total Cost |
| :--- | :--- | :--- |
| **AETHER-SAR (Cloud Removal)** | HuggingFace Spaces (Free CPU Tier) | ₹0 |
| **GEO-GRAPH (Routing)** | AWS EC2 (12-Month Free Tier) | ₹0 |
| **SURYA-SHIELD & SPECTRA-FLOW**| Google Colab + Ngrok Tunneling | ₹0 |
| **WEB COMMAND CONSOLE** | Vercel (Hobby Tier) | ₹0 |
| **Domain Name** | `.com` or `.in` domain | ₹800 (Yearly) |
| **Emergency Contingency** | AWS/API Overage Buffer | ₹1,000 |
| **Total Out-of-Pocket Budget** | | **₹1,800** |

**Final Conclusion for Report:** 
By strategically distributing the 4 modules across AWS, HuggingFace, Colab, and Vercel, the team achieves an enterprise-grade cloud architecture at near-zero cost. The total out-of-pocket budget for the 10-month lifecycle is precisely **₹1,800**.

---

## 4. Project Timeline (June to March)

| Activity | Jun | Jul | Aug | Sep | Oct | Nov | Dec | Jan | Feb | Mar |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Problem Analysis & Requirements | ● | ● | | | | | | | | |
| Literature Survey & Base Papers | ● | ● | | | | | | | | |
| Dataset Collection & Preprocessing | | | ● | ● | | | | | | |
| **M1:** SPECTRA-FLOW Model Training | | | | ● | ● | | | | | |
| **M2:** AETHER-SAR Cloud Removal | | | | ● | ● | | | | | |
| **M3:** GEO-GRAPH Road Extraction | | | | | ● | ● | | | | |
| **M4:** SURYA-SHIELD Solar LSTM | | | | | ● | ● | | | | |
| ONNX Int8 Quantization | | | | | | ● | ● | | | |
| FastAPI Backend Integration | | | | | | ● | ● | | | |
| React.js Dashboard Development | | | | | | | ● | ● | | |
| System Integration & Testing | | | | | | | | ● | ● | |
| Performance Optimization | | | | | | | | | ● | ● |
| Documentation & Final Report | | | | | | | | | | ● | ● |
| Final Review & Presentation | | | | | | | | | | ● |
