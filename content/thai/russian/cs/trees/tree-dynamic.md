---
title: การโปรแกรมแบบไดนามิกบนต้นไม้
draft: true
---

## แนวคิด

การโปรแกรมแบบพลวัต (*dynamic programming*) แก้ปัญหาใหญ่โดยแบ่งเป็นปัญหาย่อย สำหรับต้นไม้ ปัญหาย่อยสามารถแทนด้วยต้นไม้ย่อยของแต่ละโหนด เมื่อแก้ปัญหาสำหรับโหนด $i$ แล้ว คำตอบสำหรับโหนดลูกของ $i$ สามารถนำมารวมกันได้

## ตัวอย่างโจทย์

กำหนดต้นไม้ถ่วงน้ำหนัก โดย $w_{i,j}$ เป็นน้ำหนักของขอบระหว่างโหนด $i$ และ $j$ น้ำหนักของ [การจับคู่](https://github.com/algorithmica-org/algorithmica/search?q=%D9%BE%D8%A7%D8%B1%D9%88%D8%B3oc%D0%B5%D1%82%D0%B0%D0%BD%D0%B8%D0%B5) คือผลรวมน้ำหนักของขอบทั้งหมดในเซตนั้น โจทย์คือหา [การจับคู่](https://github.com/algorithmica-org/algorithmica/search?q=%D0%BF%D0%B0%D1%80%D0%BE%D1%81%D0%BE%D1%87%D0%B5%D1%82%D0%B0%D0%BD%D0%B8%D0%B5) ที่มีน้ำหนักมากที่สุด

## วิธีแก้

ให้ $dp_{i,0}$ เป็นน้ำหนักของการจับคู่สูงสุดในต้นไม้ย่อยของโหนด $i$ โดยยังไม่ได้เลือกขอบที่เชื่อม $i$ กับโหนดลูก และให้ $dp_{i,1}$ เป็นค่าเมื่อได้เลือกขอบจาก $i$ กับโหนดลูกหนึ่งโหนดแล้ว

สำหรับ $dp_{i,0}$ เนื่องจากไม่ได้เลือกขอบจาก $i$ โหนดลูกแต่ละโหนดสามารถเลือกคำตอบที่ดีที่สุดได้อิสระ:

$$dp_{i,0}=\sum_{v\in sons(i)}\max(dp_{v,0},dp_{v,1}).$$

สำหรับ $dp_{i,1}$ ต้องเลือกขอบ $(i,j)$ กับโหนดลูกเพียงหนึ่งโหนด และโหนด $j$ นั้นไม่สามารถเลือกขอบจาก $j$ กับลูกของมันได้:

$$dp_{i,1}=\max_{j\in sons(i)}\left(w_{i,j}+dp_{j,0}+\sum_{v\in sons(i),\ v\ne j}\max(dp_{v,0},dp_{v,1})\right).$$

สามารถคำนวณจากล่างขึ้นบน โดยประมวลผลโหนดลูกก่อนโหนดพ่อแม่

## โจทย์อื่น ๆ

- [ผลรวมความยาวของทุกเส้นทางในต้นไม้](https://github.com/algorithmica-org/algorithmica/search?q=%D0%A1%D1%83%D0%BC%D0%BC%D0%B0%20%D0%B4%D0%BB%D0%B8%D0%BD%20%D0%B2%D1%81%D0%B5%D1%85%20%D0%BF%D1%83%D1%82%D0%B5%D0%B9%20%D0%B2%20%D0%B4%D0%B5%D1%80%D0%B5%D0%B2%D0%B5)
- [เส้นผ่านศูนย์กลาง](https://github.com/algorithmica-org/algorithmica/search?q=%D0%94%D0%B8%D0%B0%D0%BC%D0%B5%D1%82%D1%80)

ที่มา: [Algorithmica ฉบับรัสเซีย](https://github.com/algorithmica-org/algorithmica/blob/master/content/russian/cs/trees/tree-dynamic.md) โดย Sergey Slotin / Algorithmica เผยแพร่ภายใต้ [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
