# Backup & Recovery Guide

## 1. Local MongoDB Backup
```powershell
mongodump --uri="mongodb://127.0.0.1:27017/vvit_jee_exam" --out="backups/pre_exam_$(Get-Date -Format yyyyMMdd_HHmm)"
```

## 2. Restoration
```powershell
mongorestore --uri="mongodb://127.0.0.1:27017/vvit_jee_exam" "backups/<folder>/vvit_jee_exam"
```

## 3. Assets Backup
Back up `server/storage/` alongside MongoDB dumps before and after each examination. Never delete local results after cloud sync.
