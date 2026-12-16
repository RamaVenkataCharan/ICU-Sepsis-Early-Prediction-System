# 🏥 Sepsis Early Risk Prediction System

An end-to-end Machine Learning system for **early Sepsis risk prediction** using ICU patient vital signs. This project combines **time-series feature engineering**, **XGBoost**, **hyperparameter optimization**, **SHAP explainability**, and an interactive **Streamlit web application** to demonstrate how Machine Learning can assist clinicians in identifying high-risk patients before critical deterioration.

---

## ✨ Project Highlights

- 🚑 Early prediction of Sepsis using ICU patient data
- 🧠 XGBoost model with hyperparameter optimization
- 📈 53 engineered time-series features
- 🔍 SHAP Explainability for model interpretation
- 💻 Interactive Streamlit web application
- 📊 Patient-wise train/test split to prevent data leakage
- ⚡ Modular project structure with reusable backend code
- 🏥 Built using the PhysioNet 2019 Sepsis Challenge dataset

---

# 📸 Application Preview

## 🏠 Home Page

![Home Page](screenshots/homepage.png)

---

## ✅ Healthy Patient Prediction

![Healthy Patient](screenshots/healthypatient.png)

---

## 🚨 High-Risk Patient Prediction

![High Risk Patient](screenshots/riskpatient.png)

---

# 📌 Why this project?

Sepsis is one of the leading causes of death among Intensive Care Unit (ICU) patients. Delayed diagnosis can rapidly lead to organ failure and significantly reduce the chances of survival.

Traditional monitoring often relies on observing individual vital signs independently. This project instead analyzes **how a patient's vital signs change over time**, allowing the model to recognize patterns that may indicate early signs of Sepsis before obvious clinical deterioration occurs.

Rather than depending solely on the current measurement, the model learns from the patient's recent physiological history, making its predictions more informative and clinically relevant.

---

# 📥 Dataset

This project uses the **PhysioNet Challenge 2019 – Early Prediction of Sepsis from Clinical Data** dataset.

Due to GitHub's file size limitations, the dataset is **not included** in this repository.

You can download it directly from:

**PhysioNet 2019 Challenge**
https://physionet.org/content/challenge-2019/

After downloading, place the dataset inside the following directory:

```text
data/

├── raw/
│   └── Dataset.csv
│
└── processed/
```

Then run the preprocessing notebook to automatically generate the processed training and testing datasets.

---
