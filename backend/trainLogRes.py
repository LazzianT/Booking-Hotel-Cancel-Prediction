import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.metrics import recall_score, classification_report
from sklearn.ensemble import RandomForestClassifier
from imblearn.over_sampling import SMOTE
import joblib

# =========================
# 1. LOAD DATA
# =========================
df = pd.read_csv('hotel_bookings.csv')

# =========================
# 2. HANDLE MISSING
# =========================
df['children'] = df['children'].fillna(0)
df['country'] = df['country'].fillna('Unknown')
df = df.drop(['agent', 'company'], axis=1)

# =========================
# 3. FEATURE ENGINEERING
# =========================
df['total_guests'] = df['adults'] + df['children'] + df['babies']
df['total_nights'] = df['stays_in_weekend_nights'] + df['stays_in_week_nights']

# =========================
# 4. SELECT FITUR (IMPORTANT)
# =========================
selected_cols = [
    'lead_time',
    'adr',
    'total_guests',
    'total_nights',
    'deposit_type',
    'market_segment',
    'customer_type',
    'previous_cancellations',
    'booking_changes'
]

X = df[selected_cols]
y = df['is_canceled']

# =========================
# 5. ENCODING
# =========================
X = pd.get_dummies(X, drop_first=True)

# =========================
# 6. SPLIT DATA
# =========================
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

# =========================
# 7. HANDLE IMBALANCE (ONLY TRAIN)
# =========================
smote = SMOTE(random_state=42)
X_train, y_train = smote.fit_resample(X_train, y_train)

# =========================
# 8. MODEL (FINAL)
# =========================
model = RandomForestClassifier(
    n_estimators=200,
    max_depth=10,
    random_state=42
)

model.fit(X_train, y_train)

# =========================
# 9. PREDICT + THRESHOLD TUNING
# =========================
y_prob = model.predict_proba(X_test)[:, 1]

# threshold diturunkan untuk naikkan recall
threshold = 0.4
y_pred = (y_prob > threshold).astype(int)

# =========================
# 10. EVALUATION
# =========================
recall = recall_score(y_test, y_pred)
print("Recall:", recall)

print("\nClassification Report:\n")
print(classification_report(y_test, y_pred))

# =========================
# 11. SAVE MODEL
# =========================
joblib.dump({
    'model': model,
    'columns': X.columns,
    'threshold': threshold
}, 'model.pkl')

print("\nModel saved successfully!")