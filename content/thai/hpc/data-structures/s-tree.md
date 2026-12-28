---
title: Static B-Trees
weight: 2
---

ส่วนนี้เป็นส่วนต่อเนื่องจาก [ส่วนก่อนหน้า](/hpc/data-structures/binary-search) ที่เราเพิ่มประสิทธิภาพการค้นหาด้วยการลด `branching` และปรับปรุง `memory layout` ที่นี่เรายังค้นหาใน sorted arrays เช่นเดิม แต่คราวนี้เราไม่จำกัดเพียงการดึงและเปรียบเทียบทีละหนึ่งองค์ประกอบ

ในส่วนนี้เรจะขยายแนวคิดที่พัฒนาสำหรับ `binary search` ไปยัง *static B-trees* และเร่งประสิทธิภาพเพิ่มเติมด้วย [คำสั่ง SIMD](/hpc/simd) โดยเฉพาะเรจะพัฒนาโครงสร้างข้อมูลแบบ implicit สองแบบใหม่:

- [แบบแรก](#b-tree-layout) อาศัยการจัดวางข้อมูลในหน่วยความจำของ B-tree ขึ้นอยู่กับขนาดของอาเรย์ อาจเร็วกว่า `std::lower_bound` ได้ถึง 8 เท่า โดยใช้พื้นที่เท่ากับอาเรย์และต้องจัดเรียงตำแหน่งขององค์ประกอบใหม่เพียงอย่างเดียว
- [แบบที่สอง](#b-tree-layout-1) อาศัยการจัดวางข้อมูลในหน่วยความจำของ B+ tree อาจเร็วกว่า `std::lower_bound` ได้ถึง 15 เท่า โดยใช้หน่วยความจำเพิ่มเพียง 6–7% — หรือใช้เพียง 6–7% **ของ** หน่วยความจำหากเราสามารถเก็บอาเรย์ที่เรียงลำดับเดิมไว้ได้

เพื่อแยกความแตกต่างจาก B-trees ซึ่งเป็นโครงสร้างที่มี pointers มี keys หลายร้อยถึงหลายพันตัวต่อโหนด และมีช่องว่างภายใน เราจะใช้ชื่อ *S-tree* และ *S+ tree* เพื่อกล่าวถึงการจัดวาง memory layout แบบเฉพาะเหล่านี้[^name]

[^name]: [คล้ายกับ B-trees](https://en.wikipedia.org/wiki/B-tree#Origin) “ยิ่งคุณคิดถึงความหมายของ S ใน S-trees มากเท่าไร คุณก็ยิ่งเข้าใจ S-trees ได้ดีขึ้นเท่านั้น”

<!--

Similar to how the B in B-trees stands for many thing in We even have more claim to it than Bayer had on B-tree: it is succinct, static, simd, my name, my surname.

- *S-tree*: an approach based on the implicit (pointer-free) B-layout accelerated with SIMD operations to perform search efficiently while using less memory bandwidth and is ~8x faster on small arrays and 5x faster on large arrays.
- *S+ tree*: an approach similarly based on the B+ layout and achieves up to 15x faster for small arrays and ~7x faster on large arrays. Uses 6-7% of the array memory.

There is a an obscure data structure in computer vision.

The last two approaches use SIMD, which technically disqualifies it from being binary search. This is technically not a drop-in replacement, since it requires some preprocessing, but I can't recall a lot of scenarios where you obtain a sorted array but can't spend linear time on preprocessing.

-->

เท่าที่ทราบตามความเข้าใจของผม นี่เป็นการปรับปรุงที่สำคัญเมื่อเทียบกับ [แนวทางเดิม](http://kaldewey.com/pubs/FAST__SIGMOD10.pdf) เช่นเดิมเราใช้ Clang 10 สำหรับ CPU สถาปัตยกรรม Zen 2 แต่การปรับปรุงประสิทธิภาพควรถ่ายทอดไปยังแพลตฟอร์มอื่น ๆ ส่วนใหญ่ได้โดยประมาณ รวมถึงชิปที่ใช้ Arm หากต้องการทดสอบบนเครื่องของคุณ ให้ใช้ [benchmark แบบ single-source](https://github.com/sslotin/amh-code/blob/main/binsearch/standalone.cc) ของโค้ดสุดท้าย

บทความนี้ค่อนข้างยาว และเนื่องจากยังทำหน้าที่เป็นกรณีศึกษาใน [ตำราเรียน](/hpc) เรจึงปรับปรุงอัลกอริทึมทีละขั้นเพื่อวัตถุประสงค์ทางการศึกษา หากคุณมีความเชี่ยวชาญแล้ว และคุ้นเคยกับการอ่านโค้ดที่ใช้ [intrinsics](/hpc/simd/intrinsics) เป็นจำนวนมากโดยมีบริบทเพียงเล็กน้อยหรือไม่จำเป็นเลย คุณสามารถข้ามไปยัง [โค้ดสุดท้าย](#implicit-b-tree-1) ได้โดยตรง

## B-Tree Layout

B-trees ขยายแนวคิดของ `binary search trees` โดยอนุญาตให้โหนดมีลูกมากกว่าสองโหนด แทนที่จะมีเพียงหนึ่ง key โหนดของ B-tree ระดับ order $k$ สามารถเก็บ keys ได้สูงสุด $B = (k - 1)$ ตัวในลำดับที่เรียงอยู่ และมี pointers ไปยังโหนดลูกได้สูงสุด $k$ ตัว โหนดลูกแต่ละตัว $i$ มีคุณสมบัติว่าค่า keys ทั้งหมดใน subtree ของมันอยู่ระหว่าง keys $(i - 1)$ และ $i$ ของโหนดแม่ (หากมี)

![A B-tree of order 4](../img/b-tree.jpg)

ข้อดีหลักของแนวทางนี้คือช่วยลดความสูงของต้นไม้ลงเป็น $\frac{\log_2 n}{\log_k n} = \frac{\log k}{\log 2} = \log_2 k$ เท่า ขณะที่การดึงข้อมูลแต่ละโหนดยังคงใช้เวลาประมาณเท่าเดิม — ตราบใดที่โหนดนั้นอยู่ใน [memory block](/hpc/external-memory/hierarchy) เดียวกัน

B-trees พัฒนาเป็นหลักเพื่อจัดการ on-disk databases ซึ่ง latency ในการดึงข้อมูลสุ่มเพียงหนึ่ง byte มีขนาดเทียบเท่ากับเวลาที่ใช้ในการอ่านข้อมูลถัดไป 1MB แบบเรียงลำดับ สำหรับกรณีใช้งานของเรา เรจะใช้ขนาด block เท่ากับ $B = 16$ องค์ประกอบ — หรือ $64$ bytes ซึ่งเท่ากับขนาด cache line ทำให้ความสูงของต้นไม้และจำนวนครั้งที่ต้องดึง cache line ต่อการค้นหาลดลง $\log_2 17 \approx 4$ เท่าเมื่อเทียบกับ binary search

### Implicit B-Tree

การจัดเก็บและดึง pointers ในโหนดของ B-tree สิ้นเปลืองพื้นที่ cache อันมีค่าและลดประสิทธิภาพ แต่ pointers จำเป็นต่อการเปลี่ยนโครงสร้างต้นไม้เมื่อมี inserts และ deletions อย่างไรก็ตาม เมื่อไม่มี updates และโครงสร้างของต้นไม้เป็น *static* เราสามารถกำจัด pointers ได้ ทำให้โครงสร้างกลายเป็น *implicit*

วิธีหนึ่งในการทำเช่นนี้คือขยาย [การนับแบบ Eytzinger](/hpc/data-structures/binary-search/#eytzinger-layout) ไปยังต้นไม้ $(B + 1)$-ary:

- โหนดรากมีหมายเลข $0$.
- โหนด $k$ มีโหนดลูก $(B + 1)$ โหนด ซึ่งมีหมายเลข $\\{k \cdot (B + 1) + i + 1\\}$ สำหรับ $i \in [0, B]$.

ด้วยวิธีนี้เรสามารถใช้หน่วยความจำเพิ่มเติมเพียง $O(1)$ โดยจัดสรรอาเรย์สองมิติขนาดใหญ่เพียงหนึ่งอาเรย์สำหรับเก็บ keys และใช้การคำนวณดัชนีเพื่อหาตำแหน่งของโหนดลูกในต้นไม้:

```c++
const int B = 16;

int nblocks = (n + B - 1) / B;
int btree[nblocks][B];

int go(int k, int i) { return k * (B + 1) + i + 1; }
```

<!-- todo: exact height -->

การนับแบบนี้ทำให้ B-tree สมบูรณ์หรือเกือบสมบูรณ์โดยอัตโนมัติ โดยมีความสูง $\Theta(\log_{B + 1} n)$ หากความยาวของอาเรย์เริ่มต้นไม่ใช่จำนวนทวีคูณของ $B$ block สุดท้ายจะถูกเติมด้วยค่าที่มากที่สุดใน data type นั้น

### Construction

เราสามารถสร้าง B-tree โดยคล้ายกับที่เราสร้าง Eytzinger array — ด้วยการเดิน search tree:

```c++
void build(int k = 0) {
    static int t = 0;
    if (k < nblocks) {
        for (int i = 0; i < B; i++) {
            build(go(k, i));
            btree[k][i] = (t < n ? a[t++] : INT_MAX);
        }
        build(go(k, B));
    }
}
```

วิธีนี้ถูกต้องเพราะค่าทุกตัวจากอาเรย์เริ่มต้นจะถูกคัดลอกไปยังตำแหน่งที่ไม่ซ้ำกันในอาเรย์ผลลัพธ์ และความสูงของต้นไม้เป็น $\Theta(\log_{B+1} n)$ เนื่องจากค่า $k$ ถูกคูณด้วย $(B + 1)$ ทุกครั้งที่เร descend ไปยังโหนดลูก

สังเกตว่าการนับแบบนี้ทำให้เกิดความไม่สมดุลเล็กน้อย: โหนดลูกทางซ้ายอาจมี subtree ที่ใหญ่กว่า แม้ความจริงข้อนี้จะเป็นจริงเฉพาะกับโหนดแม่จำนวน $O(\log_{B+1} n)$ โหนด

### Searches

เพื่อหา lower bound เรต้องดึง $B$ keys จากโหนด หา key แรก $a_i$ ที่ไม่ น้อยกว่า $x$ แล้ว descend ไปยังโหนดลูกที่ $i$ — แล้วทำต่อไปจนกว่าจะถึง leaf node มีหลายวิธีในการหา key แรกนั้น ตัวอย่างเช่น เรอาจทำ internal binary search เล็ก ๆ ที่ใช้ $O(\log B)$ รอบ หรืออาจเพียงเปรียบเทียบแต่ละ key ตามลำดับในเวลา $O(B)$ จนกว่าจะพบ local lower bound โดยหวังว่าจะออกจากลูปได้เร็วขึ้นเล็กน้อย

แต่เรจะไม่ทำเช่นนั้น — เพราะเราสามารถใช้ [SIMD](/hpc/simd) ได้ SIMD ไม่ทำงานได้ดีกับ branching ดังนั้นสิ่งที่เราต้องการเป็นหลักคือเปรียบเทียบกับ $B$ องค์ประกอบทั้งหมดไม่ว่าจะอย่างไร คำนวณ bitmask จากการเปรียบเทียบเหล่านั้น แล้วใช้คำสั่ง `ffs` เพื่อหาบิตที่ตรงกับ first non-lesser element:

```cpp
int mask = (1 << B);

for (int i = 0; i < B; i++)
    mask |= (btree[k][i] >= x) << i;

int i = __builtin_ffs(mask) - 1;
// now i is the number of the correct child node
```

น่าเสียดาย คอมไพเลอร์ยังไม่ฉลาดพอที่จะ [auto-vectorize](/hpc/simd/auto-vectorization) โค้ดนี้ ดังนั้นเรจึงต้องปรับโค้ดด้วยตนเอง ใน AVX2 เราสามารถโหลด 8 องค์ประกอบ เปรียบเทียบกับ search key เพื่อสร้าง [vector mask](/hpc/simd/masking) แล้วดึง scalar mask ออกจากมันด้วย `movemask` นี่คือตัวอย่างที่ลดให้เหลือเท่าที่จำเป็นและมีภาพประกอบของสิ่งที่เราต้องการทำ:

```center
       y = 4        17       65       103
       x = 42       42       42       42
   y ≥ x = 00000000 00000000 11111111 11111111
           ├┬┬┬─────┴────────┴────────┘
movemask = 0011
           ┌─┘
     ffs = 3
```

เนื่องจากเราถูกจำกัดให้ประมวลผลเพียง 8 องค์ประกอบในแต่ละครั้ง (ครึ่งหนึ่งของขนาด block / cache line ของเรา) เรต้องแบ่งองค์ประกอบเป็นสองกลุ่มแล้วรวม 8-bit masks สองอันเข้าด้วยกัน เพื่อให้ทำสิ่งนี้ได้ง่ายขึ้นเล็กน้อย เรสามารถสลับเงื่อนไขเป็น `x > y` และคำนวณ inverted mask แทน:

```c++
typedef __m256i reg;

int cmp(reg x_vec, int* y_ptr) {
    reg y_vec = _mm256_load_si256((reg*) y_ptr); // load 8 sorted elements
    reg mask = _mm256_cmpgt_epi32(x_vec, y_vec); // compare against the key
    return _mm256_movemask_ps((__m256) mask);    // extract the 8-bit mask
}
```

ตอนนี้เพื่อประมวลผล block ทั้งหมด เรต้องเรียกฟังก์ชันนี้สองครั้งแล้วรวม masks:

```c++
int mask = ~(
    cmp(x, &btree[k][0]) +
    (cmp(x, &btree[k][8]) << 8)
);
```

เพื่อ descend ลงต้นไม้ เรใช้ `ffs` กับ mask นั้นเพื่อหาหมายเลขโหนดลูกที่ถูกต้อง แล้วเรียกฟังก์ชัน `go` ที่นิยามไว้ก่อนหน้า:

```c++
int i = __builtin_ffs(mask) - 1;
k = go(k, i);
```

เพื่อคืนค่าผลลัพธ์ในที่สุด เราต้องการเพียงดึง `btree[k][i]` จากโหนดสุดท้ายที่เราเยี่ยมชม แต่ปัญหาคือบางครั้ง `local lower bound` ไม่มีอยู่ ($i \ge B$) เพราะ $x$ มีค่ามากกว่าทุก key ในโหนด ในทางทฤษฎีเรสามารถทำสิ่งเดียวกับที่เราทำสำหรับ [Eytzinger `binary search`](../binary-search/#search-implementation) และคืนค่าองค์ประกอบที่ถูกต้อง *หลังจาก* คำนวณดัชนีสุดท้าย แต่คราวนี้เราไม่มี bit trick ที่สวยงาม และต้องทำการ [หารด้วย 17](/hpc/arithmetic/division) จำนวนมากเพื่อคำนวณมัน ซึ่งจะช้าและแทบแน่นอนว่าไม่คุ้มค่า

แทนที่จะทำเช่นนั้น เราสามารถจำและคืนค่า `last local lower bound` ที่พบระหว่างการ descend ต้นไม้:

```c++
int lower_bound(int _x) {
    int k = 0, res = INT_MAX;
    reg x = _mm256_set1_epi32(_x);
    while (k < nblocks) {
        int mask = ~(
            cmp(x, &btree[k][0]) +
            (cmp(x, &btree[k][8]) << 8)
        );
        int i = __builtin_ffs(mask) - 1;
        if (i < B)
            res = btree[k][i];
        k = go(k, i);
    }
    return res;
}
```

โค้ดนี้ให้ประสิทธิภาพดีกว่าการ Implementations `binary search` ก่อนหน้าทั้งหมดอย่างมาก:

![](../img/search-btree.svg)

นี่เป็นผลลัพธ์ที่ดีมาก — แต่เรายังสามารถปรับให้ดีขึ้นได้อีก:

### Optimization

ก่อนอื่นเลย ให้จัดสรรหน่วยความจำสำหรับอาเรย์บน [hugepage](/hpc/cpu-cache/paging):

```c++
const int P = 1 << 21;                        // page size in bytes (2MB)
const int T = (64 * nblocks + P - 1) / P * P; // can only allocate whole number of pages
btree = (int(*)[16]) std::aligned_alloc(P, T);
madvise(btree, T, MADV_HUGEPAGE);
```

นี่ช่วยปรับปรุงประสิทธิภาพเล็กน้อยเมื่ออาเรย์มีขนาดใหญ่ขึ้น:

![](../img/search-btree-hugepages.svg)

ในอุดมคติเราควรเปิด hugepages สำหรับทุก [โค้ดก่อนหน้า](/hpc/data-structures/binary-search) ด้วยเพื่อให้การเปรียบเทียบเป็นธรรม แต่เรื่องนี้ไม่สำคัญมากนักเพราะทั้งหมดมีการ prefetching ในรูปแบบใดรูปแบบหนึ่งที่บรรเทาปัญหานี้แล้ว

เมื่อจัดการเรื่องนั้นเรียบร้อยแล้ว ให้เริ่มการปรับประสิทธิภาพจริงกันก่อนอันดับแรก เราต้องการใช้ compile-time constants แทน variables เท่าที่ทำได้ เพราะช่วยให้คอมไพเลอร์ฝังค่าลงใน machine code คลายลูป ปรับ arithmetic และทำสิ่งต่าง ๆ ให้เราได้ฟรี ๆ โดยเฉพาะเราต้องการรู้ความสูงของต้นไม้ล่วงหน้า:

<!-- todo: maybe this can be computed simpler? -->

```c++
constexpr int height(int n) {
    // grow the tree until its size exceeds n elements
    int s = 0, // total size so far
        l = B, // size of the next layer
        h = 0; // height so far
    while (s + l - B < n) {
        s += l;
        l *= (B + 1);
        h++;
    }
    return h;
}

const int H = height(N);
```

<!--

```c++
constexpr std::pair<int, int> precalc(int n) {
    int s = 0, // total size
        l = B, // size of next layer
        h = 0; // height so far
    while (s + l - B < n) {
        s += l;
        l *= (B + 1);
        h++;
    }
    int r = (n - s + B - 1) / B; // remaining blocks on the last layer
    return {h, s / B + (r + B) / (B + 1) * (B + 1)};
}

const int [height, nblocks] = precalc(N);
```

-->

ต่อไปเรสามารถหา local lower bound ในโหนดได้เร็วขึ้น แทนที่จะคำนวณแยกกันสำหรับสอง 8-element blocks แล้วรวม 8-bit masks สองอันเข้าด้วยกัน เราสามารถรวม vector masks ด้วย [packs](https://www.intel.com/content/www/us/en/docs/intrinsics-guide/index.html#ig_expand=3037,4870,6715,4845,3853,90,7307,5993,2692,6946,6949,5456,6938,5456,1021,3007,514,518,7253,7183,3892,5135,5260,3915,4027,3873,7401,4376,4229,151,2324,2310,2324,4075,6130,4875,6385,5259,6385,6250,1395,7253,6452,7492,4669,4669,7253,1039,1029,4669,4707,7253,7242,848,879,848,7251,4275,879,874,849,833,6046,7250,4870,4872,4875,849,849,5144,4875,4787,4787,4787,5227,7359,7335,7392,4787,5259,5230,5223,6438,488,483,6165,6570,6554,289,6792,6554,5230,6385,5260,5259,289,288,3037,3009,590,604,5230,5259,6554,6554,5259,6547,6554,3841,5214,5229,5260,5259,7335,5259,519,1029,515,3009,3009,3011,515,6527,652,6527,6554,288,3841,5230,5259,5230,5259,305,5259,591,633,633,5259,5230,5259,5259,3017,3018,3037,3018,3017,3016,3013,5144&text=_mm256_packs_epi32&techs=AVX,AVX2) instruction และดึงผลลัพธ์ออกด้วย `movemask` เพียงครั้งเดียว:

```c++
unsigned rank(reg x, int* y) {
    reg a = _mm256_load_si256((reg*) y);
    reg b = _mm256_load_si256((reg*) (y + 8));

    reg ca = _mm256_cmpgt_epi32(a, x);
    reg cb = _mm256_cmpgt_epi32(b, x);

    reg c = _mm256_packs_epi32(ca, cb);
    int mask = _mm256_movemask_epi8(c);

    // we need to divide the result by two because we call movemask_epi8 on 16-bit masks:
    return __tzcnt_u32(mask) >> 1;
}
```

คำสั่งนี้แปลง 32-bit integers ที่เก็บในสอง registers ให้เป็น 16-bit integers ที่เก็บใน one register — ในกรณีของเรา คือการรวม vector masks เข้าด้วยกันอย่างมีประสิทธิภาพ สังเกตว่าเราได้สลับลำดับการเปรียบเทียบ — ทำให้เราไม่ต้อง invert mask ในตอนท้าย แต่เรต้อง subtract[^float] หนึ่งจาก search key เพียงครั้งเดียวในตอนต้นเพื่อให้ถูกต้อง (ไม่งั้นจะทำงานเหมือน `upper_bound`).

[^float]: หากคุณต้องทำงานกับ [floating-point](/hpc/arithmetic/float) keys ให้พิจารณาว่า `upper_bound` เพียงพอหรือไม่ — เนื่องจากหากคุณต้องการ `lower_bound` โดยเฉพาะ การลบหนึ่งหรือ machine epsilon จาก search key จะไม่ได้ผล: คุณต้อง [หาจำนวนที่แทนได้ก่อนหน้า](https://stackoverflow.com/questions/10160079/how-to-find-nearest-next-previous-double-value-numeric-limitsepsilon-for-give) แทน นอกจากบาง corner cases แล้ว วิธีนี้โดยหลักคือการตีความ bits ของมันเป็น integer ลบหนึ่งแล้วตีความกลับเป็น float (ซึ่งทำงานได้อย่างมหัศจรรย์เพราะ [IEEE-754 floating-point numbers](/hpc/arithmetic/ieee-754) ถูกจัดเก็บในหน่วยความจำอย่างไร)

ปัญหาคือคำสั่งนี้ทำ interleaving แบบแปลก ๆ ที่ผลลัพธ์ถูกเขียนในลำดับ `a1 b1 a2 b2` แทนที่จะเป็น `a1 a2 b1 b2` ที่เราต้องการ — คำสั่ง AVX2 หลายคำสั่งมักทำเช่นนี้ เพื่อแก้ไข เรต้อง [permute](/hpc/simd/shuffling) vector ที่ได้ แต่แทนที่จะทำขณะ query time เราสามารถเพียง permute ทุกโหนดระหว่าง preprocessing:

```c++
void permute(int *node) {
    const reg perm = _mm256_setr_epi32(4, 5, 6, 7, 0, 1, 2, 3);
    reg* middle = (reg*) (node + 4);
    reg x = _mm256_loadu_si256(middle);
    x = _mm256_permutevar8x32_epi32(x, perm);
    _mm256_storeu_si256(middle, x);
}
```

ตอนนี้เราเพียงเรียก `permute(&btree[k])` ทันทีหลังจากสร้างโหนดเสร็จ อาจมีวิธีที่เร็วกว่าในการสลับ middle elements แต่เราจะปล่อยไว้ตรงนี้เพราะเวลาสำหรับ preprocessing ยังไม่สำคัญมากในตอนนี้

SIMD routine ใหม่นี้เร็วขึ้นอย่างมากเพราะ extra `movemask` ช้า และยัง blending สอง masks ใช้คำสั่งค่อนข้างมาก น่าเสียดายตอนนี้เราไม่สามารถทำ `res = btree[k][i]` update แบบเดิมได้อีกเพราะองค์ประกอบถูก permute เราสามารถแก้ปัญหานี้ด้วย bit-level trickery บางอย่างเกี่ยวกับ `i` แต่ indexing small lookup table กลับเร็วกว่าและไม่ต้องใช้ branch ใหม่:

```c++
const int translate[17] = {
    0, 1, 2, 3,
    8, 9, 10, 11,
    4, 5, 6, 7,
    12, 13, 14, 15,
    0
};

void update(int &res, int* node, unsigned i) {
    int val = node[translate[i]];
    res = (i < B ? val : res);
}
```

ขั้นตอน `update` นี้ใช้เวลาบ้าง แต่ไม่อยู่บน critical path ระหว่าง iterations จึงไม่ส่งผลต่อประสิทธิภาพจริงมากนัก

นำทั้งหมดมาประกอบกัน (และละเว้นการปรับแต่ง minor อื่น ๆ บางส่วน):

```c++
int lower_bound(int _x) {
    int k = 0, res = INT_MAX;
    reg x = _mm256_set1_epi32(_x - 1);
    for (int h = 0; h < H - 1; h++) {
        unsigned i = rank(x, &btree[k]);
        update(res, &btree[k], i);
        k = go(k, i);
    }
    // the last branch:
    if (k < nblocks) {
        unsigned i = rank(x, btree[k]);
        update(res, &btree[k], i);
    }
    return res;
}
```

งานทั้งหมดนี้ช่วยประหยัดเวลาได้ประมาณ 15–20%:

![](../img/search-btree-optimized.svg)

จนถึงตอนนี้ผลลัพธ์ยังไม่รู้สึกน่าพอใจนัก แต่เราจะนำแนวคิดการปรับประสิทธิภาพเหล่านี้ไปใช้ซ้ำในภายหลัง

โค้ดปัจจุบันมีปัญหาสำคัญสองประการ:

-ขั้นตอน `update` มีต้นทุนค่อนข้างสูง โดยเฉพาะอย่างยิ่งเมื่อมีโอกาสสูงมากที่มันจะไม่มีประโยชน์เลย: ใน 16 จาก 17 ครั้ง เราสามารถดึงผลลัพธ์จาก block สุดท้ายได้โดยตรง
- เราทำจำนวนรอบที่ไม่คงที่ ทำให้เกิดปัญหา branch prediction คล้ายกับที่เกิดกับ [Eytzinger binary search](/hpc/data-structures/binary-search/#removing-the-last-branch); คุณยังสามารถเห็นได้ในกราฟนี้ แต่ latency bumps มีคาบ $2^4$

เพื่อแก้ปัญหาเหล่านี้ เราต้องเปลี่ยน layout เล็กน้อย

## B+ Tree Layout

บ่อยครั้งที่ผู้คนพูดถึง B-trees พวกเขาจริง ๆ แล้วหมายถึง *B+ trees* ซึ่งเป็นการดัดแปลงที่แยกระหว่างโหนดสองประเภท:

- *Internal nodes* เก็บ keys ได้สูงสุด $B$ ตัว และมี $(B + 1)$ pointers ไปยังโหนดลูก key ลำดับที่ $i$ จะเท่ากับ smallest key ใน subtree ของโหนดลูกที่ $(i + 1)$ เสมอ
- *Data nodes* หรือ *leaves* เก็บ keys ได้สูงสุด $B$ ตัว pointer ไปยัง leaf node ถัดไป และ optionally ค่าที่เกี่ยวข้องกับแต่ละ key — หากโครงสร้างนี้ใช้เป็น key-value map

ข้อดีของแนวทางนี้ประกอบด้วย search time ที่เร็วกว่า (เพราะ internal nodes เก็บเพียง keys) และความสามารถในการ iterate ผ่านช่วงของ entries ได้เร็ว (โดย following next leaf node pointers) แต่ต้องแลกกับ memory overhead บางส่วน: เราต้องเก็บสำเนาของ keys ใน internal nodes

![A B+ tree of order 4](../img/bplus.png)

กลับไปที่กรณีใช้งานของเรา layout นี้สามารถช่วยแก้ปัญหาสองข้อของเราได้:

- ไม่ว่าโหนดสุดท้ายที่เรา descend ไปจะมี local lower bound หรือเป็น first key ของ next leaf node เราก็ไม่จำเป็นต้องเรียก `update` ในแต่ละ iteration
- ความลึกของ leaves ทุกโหนดคงที่ เพราะ B+ trees เติบโตที่ root ไม่ได้เติบโตที่ leaves ซึ่งตัดความจำเป็นในการ branching ออกไป <!-- todo: elaborate on that -->

ข้อเสียคือ layout นี้ไม่ *succinct*: เราต้องการหน่วยความจำเพิ่มเติมสำหรับเก็บ internal nodes — โดยเฉพาะประมาณ $\frac{1}{16}$ ของขนาดอาเรย์เดิม — แต่การปรับปรุงประสิทธิภาพจะคุ้มค่ากว่ามาก

### Implicit B+ Tree

เพื่อทำให้ arithmetic ของพอยน์เตอร์ชัดเจนยิ่งขึ้น เราจะเก็บต้นไม้ทั้งหมดไว้ในอาร์เรย์มิติเดียว และเพื่อลดการคำนวณดัชนีขณะทำงาน เราจะเก็บแต่ละเลเยอร์ต่อเนื่องกัน และใช้ออฟเซตที่คำนวณได้ในเวลา compile time เพื่อเข้าถึงพวกมัน: ค่าของโหนดหมายเลข `k` บนเลเยอร์ `h` เริ่มที่ `btree[offset(h) + k * B]` และโหนดลูกที่ $i$ ของมันจะอยู่ที่ `btree[offset(h - 1) + (k * (B + 1) + i) * B]`

เพื่อ Implement ทั้งหมดนี้ เราต้องใช้ `constexpr` functions เพิ่มอีกเล็กน้อย:

```c++
// number of B-element blocks in a layer with n keys
constexpr int blocks(int n) {
    return (n + B - 1) / B;
}

// number of keys on the layer previous to one with n keys
constexpr int prev_keys(int n) {
    return (blocks(n) + B) / (B + 1) * B;
}

// height of a balanced n-key B+ tree
constexpr int height(int n) {
    return (n <= B ? 1 : height(prev_keys(n)) + 1);
}

// where the layer h starts (layer 0 is the largest)
constexpr int offset(int h) {
    int k = 0, n = N;
    while (h--) {
        k += blocks(n) * B;
        n = prev_keys(n);
    }
    return k;
}

const int H = height(N);
const int S = offset(H); // the tree size is the offset of the (non-existent) layer H

int *btree; // the tree itself is stored in a single hugepage-aligned array of size S
```

สังเกตว่าเราจัดเก็บ layers ในลำดับย้อนกลับ แต่โหนดภายใน layer และข้อมูลในโหนดเหล่านั้นยังคงเรียงจากซ้ายไปขวา และ layers ถูก numbered จากล่างขึ้นบน: leaves สร้าง layer ที่ศูนย์ และ root คือ layer `H - 1`. เหล่านี้เป็นเพียงการตัดสินใจตามอำเภอใจ — เพียงแค่ Implement ในโค้ดได้ง่ายกว่าเล็กน้อย

### Construction

เพื่อสร้างต้นไม้จาก sorted array `a` ก่อนอื่นเราต้องคัดลอกมันไปยัง zeroth layer และ fills ด้วย infinities:

```c++
memcpy(btree, a, 4 * N);

for (int i = N; i < S; i++)
    btree[i] = INT_MAX;
```

ตอนนี้เราสร้าง internal nodes ทีละ layer สำหรับแต่ละ key เราต้อง descend ไปทางขวาของมัน แล้ว always ไปทางซ้ายจนกว่าจะถึง leaf node แล้วจึง take first key ของมัน — ซึ่งจะเป็นค่าที่น้อยที่สุดใน subtree:

```c++
for (int h = 1; h < H; h++) {
    for (int i = 0; i < offset(h + 1) - offset(h); i++) {
        // i = k * B + j
        int k = i / B,
            j = i - k * B;
        k = k * (B + 1) + j + 1; // compare to the right of the key
        // and then always to the left
        for (int l = 0; l < h - 1; l++)
            k *= (B + 1);
        // pad the rest with infinities if the key doesn't exist
        btree[offset(h) + i] = (k * B < N ? btree[k * B] : INT_MAX);
    }
}
```

และเป็นการตกแต่งสุดท้าย — เราต้อง permute keys ใน internal nodes เพื่อค้นหาได้เร็วขึ้น:

```c++
for (int i = offset(1); i < S; i += B)
    permute(btree + i);
```

เราเริ่มจาก `offset(1)` และโดยเฉพาะอย่างยิ่งเราไม่ permute leaf nodes และปล่อยอาเรย์ให้อยู่ในลำดับเรียงเดิม แรงจูงใจคือหาก keys ถูก permute เราจะต้องทำ complex index translation ที่เราทำใน `update` และมันอยู่ใน critical path เมื่อ operations นี้เป็น operation สุดท้าย ดังนั้นเพียงสำหรับ layer นี้ เราจึงสลับไปใช้ original mask-blending local lower bound procedure

### Searching

ขั้นตอนการค้นหาง่ายกว่าเมื่อเทียบกับ B-tree layout: เราไม่ต้องทำ `update` และ execute เพียงจำนวน iterations ที่คงที่ — แม้ว่ารอบสุดท้ายจะมี special treatment บ้าง:

```c++
int lower_bound(int _x) {
    unsigned k = 0; // we assume k already multiplied by B to optimize pointer arithmetic
    reg x = _mm256_set1_epi32(_x - 1);
    for (int h = H - 1; h > 0; h--) {
        unsigned i = permuted_rank(x, btree + offset(h) + k);
        k = k * (B + 1) + i * B;
    }
    unsigned i = direct_rank(x, btree + k);
    return btree[k + i];
}
```

การสลับไปใช้ B+ layout คุ้มค่ากว่ามาก: S+ tree เร็วกว่า optimized S-tree 1.5–3 เท่า:

![](../img/search-bplus.svg)

Spikes ที่ปลายสูงของกราฟเกิดจาก L1 TLB ไม่ใหญ่พอ: มันมี 64 entries ดังนั้นสามารถจัดการข้อมูลได้สูงสุด 64 × 2 = 128MB ซึ่งพอดีกับที่จำเป็นสำหรับการเก็บ `2^25` integers S+ tree ถึง limit นี้เร็วกว่าเล็กน้อยเพราะ ~7% memory overhead

### Comparison with `std::lower_bound`

เราเดินทางมาไกลจาก binary search แล้ว:

![](../img/search-all.svg)

ที่ขนาดเหล่านี้ การดู relative speedup จะสมเหตุสมผลกว่า:

![](../img/search-relative.svg)

Cliffs ที่ต้นกราฟเกิดขึ้นเพราะ running time ของ `std::lower_bound` เติบโตอย่างราบรื่นตามขนาดอาเรย์ ขณะที่สำหรับ S+ tree มัน locally flat และเพิ่มขึ้นเป็น discrete steps เมื่อต้องเพิ่ม layer ใหม่

มี asterisk สำคัญข้อหนึ่งที่เราไม่ได้พูดถึงคือสิ่งที่เราวัดไม่ใช่ real latency แต่คือ *reciprocal throughput* — เวลาทั้งหมดที่ใช้ execute queries จำนวนมากหารด้วยจำนวน queries:

```c++
clock_t start = clock();

for (int i = 0; i < m; i++)
    checksum ^= lower_bound(q[i]);

float seconds = float(clock() - start) / CLOCKS_PER_SEC;
printf("%.2f ns per query\n", 1e9 * seconds / m);
```

เพื่อวัด *actual* latency เราต้องใส่ dependency ระหว่าง loop iterations เพื่อให้ query ถัดไปไม่สามารถเริ่มก่อนที่ query ก่อนหน้าจะจบ:

```c++
int last = 0;

for (int i = 0; i < m; i++) {
    last = lower_bound(q[i] ^ last);
    checksum ^= last;
}
```

ในแง่ของ real latency speedup ไม่ค่อย impressive:

![](../img/search-relative-latency.svg)

Performance boost ส่วนใหญ่ของ S+ tree มาจากการ removing branching และ minimizing memory requests ซึ่งช่วยให้สามารถ overlap execution ของ adjacent queries หลายรายการ — ดูเหมือนว่าโดยเฉลี่ยประมาณสามรายการ

<!-- grouping requests together explicitly? -->

แม้ไม่มีใครนอกจากบรรดา HFT people สนใจ real latency และทุกคน gerçekๆ แล้ววัด throughput แม้จะใช้คำว่า "latency" แต่ความแตกต่างนี้ยังคงเป็นสิ่งที่ต้องคำนึงถึงเมื่อคาดการณ์ possible speedup ใน user applications

### Modifications and Further Optimizations

<!--

Bloated:

```c++
void permute32(int *node) {
    // a b c d 1 2 3 4 -> (a c) (b d) (1 3) (2 4) -> (a c) (1 3) (b d) (2 4)
    reg x = _mm256_load_si256((reg*) (node + 8));
    reg y = _mm256_load_si256((reg*) (node + 16));
    _mm256_storeu_si256((reg*) (node + 8), y);
    _mm256_storeu_si256((reg*) (node + 16), x);
    permute16(node);
    permute16(node + 16);
}

unsigned permuted_rank32(reg x, int *node) {
    reg a = _mm256_load_si256((reg*) node);
    reg b = _mm256_load_si256((reg*) (node + 8));
    reg c = _mm256_load_si256((reg*) (node + 16));
    reg d = _mm256_load_si256((reg*) (node + 24));

    reg ca = _mm256_cmpgt_epi32(a, x);
    reg cb = _mm256_cmpgt_epi32(b, x);
    reg cc = _mm256_cmpgt_epi32(c, x);
    reg cd = _mm256_cmpgt_epi32(d, x);

    reg cab = _mm256_packs_epi32(ca, cb);
    reg ccd = _mm256_packs_epi32(cc, cd);
    reg cabcd = _mm256_packs_epi16(cab, ccd);
    unsigned mask = _mm256_movemask_epi8(cabcd);

    return __tzcnt_u32(mask);
}
```

```c++
unsigned rank32(reg x, int *node) {
    unsigned mask = cmp(x, node)
                  | (cmp(x, node + 8) << 8)
                  | (cmp(x, node + 16) << 16)
                  | (cmp(x, node + 24) << 24);
```

That's it. This implementation should outperform even the [state-of-the-art indexes](http://kaldewey.com/pubs/FAST__SIGMOD10.pdf) used in high-performance databases, though it's mostly due to the fact that data structures used in real databases have to support fast updates while we don't.

The problem has more dimensions.

-->

To minimize the number of memory accesses during a query, we can increase the block size. To find the local lower bound in a 32-element node (spanning two cache lines and four AVX2 registers), we can use a [similar trick](https://github.com/sslotin/amh-code/blob/a74495a2c19dddc697f94221629c38fee09fa5ee/binsearch/bplus32.cc#L94) that uses two `packs_epi32` and one `packs_epi16` to combine masks.

We can also try to use the cache more efficiently by controlling where each tree layer is stored in the cache hierarchy. We can do that by prefetching nodes to a [specific level](/hpc/cpu-cache/prefetching/#การดงขอมลลวงหนาดวยซอฟตแวร-software-prefetching) and using [non-temporal reads](/hpc/cpu-cache/bandwidth/#การขาม-cache) during queries.

I implemented two versions of these optimizations: the one with a block size of 32 and the one where the last read is non-temporal. They don't improve the throughput:

![](../img/search-bplus-other.svg)

…but they do make the latency lower:

![](../img/search-latency-bplus.svg)

Ideas that I have not yet managed to implement but consider highly perspective are:

- Make the block size non-uniform. The motivation is that the slowdown from having one 32-element layer is less than from having two separate layers. Also, the root is often not full, so perhaps sometimes it should have only 8 keys or even just one key. Picking the optimal layer configuration for a given array size should remove the spikes from the relative speedup graph and make it look more like its upper envelope.

  I know how to do it with code generation, but I went for a generic solution and tried to [implement](
https://github.com/sslotin/amh-code/blob/main/binsearch/bplus-adaptive.cc) it with the facilities of modern C++, but the compiler can't produce optimal code this way.
- Group nodes with one or two generations of its descendants (~300 nodes / ~5k keys) so that they are close in memory — in the spirit of what [FAST](http://kaldewey.com/pubs/FAST__SIGMOD10.pdf) calls hierarchical blocking. This reduces the severity of TLB misses and also may improve the latency as the memory controller may choose to keep the [RAM row buffer](/hpc/cpu-cache/aos-soa/#ram-specific-timings) open, anticipating local reads.
- Optionally use prefetching on some specific layers. Aside from to the $\frac{1}{17}$-th chance of it fetching the node we need, the hardware prefetcher may also get some of its neighbors for us if the data bus is not busy. It also has the same TLB and row buffer effects as with blocking.

Other possible minor optimizations include:

- Permuting the nodes of the last layer as well — if we only need the index and not the value.
- Reversing the order in which the layers are stored to left-to-right so that the first few layers are on the same page.
- Rewriting the whole thing in assembly, as the compiler seems to struggle with pointer arithmetic.
- Using [blending](/hpc/simd/masking) instead of `packs`: you can odd-even shuffle node keys (`[1 3 5 7] [2 4 6 8]`), compare against the search key, and then blend the low 16 bits of the first register mask with the high 16 bits of the second. Blending is slightly faster on many architectures, and it may also help to alternate between packing and blending as they use different subsets of ports. (Thanks to Const-me from HackerNews for [suggesting](https://news.ycombinator.com/item?id=30381912) it.)
- Using [popcount](/hpc/simd/shuffling/#shuffles-and-popcount) instead of `tzcnt`: the index `i` is equal to the number of keys less than `x`, so we can compare `x` against all keys, combine the vector mask any way we want, call `maskmov`, and then calculate the number of set bits with `popcnt`. This removes the need to store the keys in any particular order, which lets us skip the permutation step and also use this procedure on the last layer as well.
- Defining the key $i$ as the *maximum* key in the subtree of child $i$ instead of the *minimum* key in the subtree of child $(i + 1)$. The correctness doesn't change, but this guarantees that the result will be stored in the last node we access (and not in the first element of the next neighbor node), which lets us fetch slightly fewer cache lines.

Note that the current implementation is specific to AVX2 and may require some non-trivial changes to adapt to other platforms. It would be interesting to port it for Intel CPUs with AVX-512 and Arm CPUs with 128-bit NEON, which may require some [trickery](https://github.com/WebAssembly/simd/issues/131) to work.

<!--

Mobile and some older CPUs only have 128-bit wide registers, and some high-end CPUs have 512-bit registers. and some computers even have different cache line size. NEON would require some [trickery](https://github.com/WebAssembly/simd/issues/131)

-->

With these optimizations implemented, I wouldn't be surprised to see another 10-30% improvement and over 10x speedup over `std::lower_bound` on large arrays for some platforms.

### As a Dynamic Tree

The comparison is even more favorable against `std::set` and other pointer-based trees. In our benchmark, we add the same elements (without measuring the time it takes to add them) and use the same lower bound queries, and the S+ tree is up to 30x faster:

![](../img/search-set-relative.svg)

This suggests that we can probably use this approach to also improve on *dynamic* search trees by a large margin.

To validate this hypothesis, I added an array of 17 indices for each node that point to where their children should be and used this array to descend the tree instead of the usual implicit numbering. This array is separate from the tree, not aligned, and isn't even on a hugepage — the only optimization we do is prefetch the first and the last pointer of a node.

I also added [B-tree from Abseil](https://abseil.io/blog/20190812-btree) to the comparison, which is the only widely-used B-tree implementation I know of. It performs just slightly better than `std::lower_bound`, while the S+ tree with pointers is ~15x faster for large arrays:

<!--

My next priorities is to adapt it to segment trees, which I know how to do, and to B-trees, which I don't exactly know how to do. But comparing to `std::set` hints that there may be up to 30x improvements:

`absl::btree_set`, the only widely-used B-tree implementation I know, is just slightly faster than binary search.

-->

![](../img/search-set-relative-all.svg)

Of course, this comparison is not fair, as implementing a dynamic search tree is a more high-dimensional problem.

We'd also need to implement the update operation, which will not be that efficient, and for which we'd need to sacrifice the fanout factor. But it still seems possible to implement a 10-20x faster `std::set` and a 3-5x faster `absl::btree_set`, depending on how you define "faster" — and this is one of the things we'll [attempt to do next](https://github.com/algorithmica-org/algorithmica/search?q=..%2Fb-tree).

<!--

A ~15x improvement is definitely worth it — and the memory overhead is not large, as we only need to store pointers (indices, actually) for internal nodes. It may be higher, because we need to fetch two separate memory blocks, or lower, because we need to handle updates somehow. Either way, this will be an interesting optimization problem.

though it's mostly due to the fact that data structures used in real databases have to support fast updates while we don't.

The problem has more dimensions.

-->

### Acknowledgements

This [StackOverflow answer](https://stackoverflow.com/questions/20616605/using-simd-avx-sse-for-tree-traversal) by Cory Nelson is where I took the permuted 16-element search trick from.

<!--

I stole some pictures from blogs and I can't find the originals.

-->

## ที่มาและใบอนุญาต
แปลจากบทความภาษาอังกฤษ “Static B-Trees” โดย Sergey Slotin / Algorithmica เงื่อนไขการเผยแพร่ส่วนภาษาอังกฤษอยู่ระหว่างขอยืนยัน ดู [สถานะสิทธิ์และเครดิต](/rights/) — ต้นฉบับ: https://github.com/algorithmica-org/algorithmica/blob/master/content/english/hpc/data-structures/s-tree.md
