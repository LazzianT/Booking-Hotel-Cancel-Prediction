import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.metrics import recall_score, classification_report
from imblearn.over_sampling import SMOTE
from xgboost import XGBClassifier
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

# 🔥 lebih fair (tidak terlalu tajam)
df['cancel_rate'] = df['previous_cancellations'] / (
    df['previous_cancellations'] + df['previous_bookings_not_canceled'] + 3
)

# 🔥 fitur tambahan ringan
df['is_high_lead'] = (df['lead_time'] > 60).astype(int)

# =========================
# 4. SELECT FITUR (CLEAN)
# =========================
selected_cols = [
    'lead_time',
    'adr',
    'total_guests',
    'total_nights',
    'deposit_type',
    'market_segment',
    'customer_type',
    'booking_changes',
    'previous_bookings_not_canceled',
    'is_repeated_guest',
    'is_high_lead',
    'cancel_rate'   # 🔥 cukup ini saja (tidak redundant)
]

X = df[selected_cols]
y = df['is_canceled']

# =========================
# 5. ENCODING
# =========================
X = pd.get_dummies(X, drop_first=True)

# =========================
# 6. SPLIT
# =========================
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

# =========================
# 7. SMOTE (BALANCING)
# =========================
smote = SMOTE(random_state=42)
X_train, y_train = smote.fit_resample(X_train, y_train)

# =========================
# 8. MODEL (TUNED)
# =========================
model = XGBClassifier(
    n_estimators=300,
    max_depth=4,            # 🔥 lebih general (tidak overfit)
    learning_rate=0.05,     # 🔥 lebih stabil
    subsample=0.8,
    colsample_bytree=0.8,
    scale_pos_weight=1,
    eval_metric='logloss'
)

model.fit(X_train, y_train)

# =========================
# 9. PREDICT
# =========================
y_prob = model.predict_proba(X_test)[:, 1]

# 🔥 threshold lebih balance
threshold = 0.55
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

print("\nModel saved!")