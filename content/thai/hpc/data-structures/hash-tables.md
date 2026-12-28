---
title: Hash Tables
weight: 8
draft: true
---

## Hash Tables

![](https://upload.wikimedia.org/wikipedia/commons/thumb/7/7d/Hash_table_3_1_1_0_1_0_0_SP.svg/2560px-Hash_table_3_1_1_0_1_0_0_SP.svg.png =500x)

----

### Chaining

![](https://upload.wikimedia.org/wikipedia/commons/d/d0/Hash_table_5_0_1_1_1_1_1_LL.svg =500x)

ใช้ linked list หรืออาร์เรย์ที่ขยายได้หลายเส้นเพื่อเก็บรายการที่แฮชลงช่องเดียวกัน

----

### Open Addressing

![](https://upload.wikimedia.org/wikipedia/commons/b/bf/Hash_table_5_0_1_1_1_1_0_SP.svg =500x)

มีจำนวนช่องคงที่และฟังก์ชัน hash $f_i(x)$ ที่บอกว่าต้องไปดูช่องใดในขั้นตอนที่ $i$

----

การใช้ cyclic array:

```cpp
struct hashmap {
    const int size = (1<<24);
    int a[size] = {-1}, b[size];

    static inline int h(int x) { return (x^179)*7; }

    void add(int x, int y) {
        int k = h(x) % size;
        while (a[k] != -1 && a[k] != x)
            k = (k + 1) % size;
        a[k] = x, b[k] = y; 
    }

    int get(int x) {
        for (int k = h(x) % size; a[k] != -1; k = (k + 1) % size)
            if (a[k] == x)
                return b[k];
        return -1;
    }
};
```

ทั้งสองแบบมีความซับซ้อนเชิง asymptotics เท่ากัน แต่ความเร็วจริงต่างกันประมาณ 2–3 เท่า

----

![](https://upload.wikimedia.org/wikipedia/commons/1/1c/Hash_table_average_insertion_time.png =500x)

ข้อเสียเพียงอย่างเดียวคือต้อง rehash บ่อยขึ้นเมื่อ load factor เพิ่มขึ้น

## ที่มาและใบอนุญาต
แปลจากบทความภาษาอังกฤษ “Hash Tables” โดย Sergey Slotin / Algorithmica เงื่อนไขการเผยแพร่ส่วนภาษาอังกฤษอยู่ระหว่างขอยืนยัน ดู [สถานะสิทธิ์และเครดิต](/rights/) — ต้นฉบับ: https://github.com/algorithmica-org/algorithmica/blob/master/content/english/hpc/data-structures/hash-tables.md