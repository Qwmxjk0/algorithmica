---
title: Algorithms for Modern Hardware
menuTitle: HPC
weight: 5
#authors:
#- Sergey Slotin
#created: "Feb 2021"
#date: 2021-09-16
noToc: true
---

นี่คือหนังสือที่จะเผยแพร่ในชื่อ "Algorithms for Modern Hardware" โดย [Sergey Slotin](http://sereja.me/) ซึ่งเป็นหนังสือเกี่ยวกับการประมวลผลประสิทธิภาพสูง (high performance computing)

หนังสือเล่มนี้มีกลุ่มเป้าหมายคือทุกคน ตั้งแต่วิศวกรผู้ดูแลสมรรถนะและนักวิจัยอัลกอริทึมเชิงปฏิบัติ ไปจนถึงนักศึกษาวิทยาการคอมพิวเตอร์ระดับปริญญาตรีที่เพิ่งจบรายวิชาอัลกอริทึมขั้นสูง และต้องการเรียนรู้วิธีปฏิบัติเพิ่มเติมในการเร่งโปรแกรม ให้มากกว่าการเปลี่ยนจาก $O(n \log n)$ เป็น $O(n \log \log n)$

เนื้อหาทั้งหมดของหนังสือถูก [host บน GitHub](https://github.com/algorithmica-org/algorithmica) โดยมีโค้ดอยู่ใน [ที่เก็บแยกต่างหาก](https://github.com/sslotin/scmm-code) แม้นี่ไม่ใช่โปรเจกต์แบบร่วมมือกัน แต่ทุกการมีส่วนร่วมและความคิดเห็นยินดีต้อนรับ

### FAQ

**การแก้บั๊ก/พิมพ์ผิด.** หากพบข้อผิดพลาดในหน้าใด โปรดดำเนินการอย่างใดอย่างหนึ่งต่อไปนี้ ตามลำดับความนิยม:

- แก้ไขได้ทันทีโดยคลิกไอคอนดินสอที่มุมขวาบนของหน้าใดก็ได้ (เปิด [Prose](https://prose.io/) editor) หรือแบบดั้งเดิมโดยแก้ไขหน้าโดยตรงบน GitHub (มีลิงก์ไปยังต้นฉบับที่มุมขวาบนด้วย);
- สร้าง [issue บน GitHub](https://github.com/algorithmica-org/algorithmica/issues);
- [บอกฉัน](http://sereja.me/) โดยตรง;

หรือปล่อยความคิดเห็นในเว็บไซต์อื่นที่มีการอภิปราย — ฉันอ่านส่วนใหญ่ของ [HackerNews](https://news.ycombinator.com/from?site=algorithmica.org), [CodeForces](https://codeforces.com/profile/sslotin) และ [Twitter](https://twitter.com/sergey_slotin) ที่ฉันถูกกล่าวถึง

**วันที่เผยแพร่.** หนังสือถูกแบ่งเป็นหลายส่วน ที่ฉันวางแผนจะทำให้เสร็จตามลำดับพร้อมช่วงพักยาวระหว่างกัน ส่วนที่ 1: การวิศวกรรมสมรรถนะ เสร็จประมาณ 75% ณ เดือนมีนาคม 2022 และหวังว่าจะเสร็จมากกว่า 95% ภายในฤดูร้อนนี้

สำหรับหนังสือ open-source อย่างเล่มนี้ คำว่า "release" โดยพื้นฐานหมายถึง:

- ทำทุกส่วนที่จำเป็นให้เสร็จและเติมทุกรายการที่ค้าง,
- เกือบ freeze สารบัญ (ยกเว้น case studies),
- ทำการแก้ไขและตรวจทานอย่างละเอียดรอบสุดท้าย (หวังว่าจะมีความช่วยเหลือจากบรรณาชีพมืออาชีพ — ฉันยังไม่เข้าใจวิธีใช้เครื่องหมายจุลภาคในภาษาอังกฤษ),
- วาดภาพประกอบ (ฉันยืมจำนวนมากที่แสดงอยู่ปัจจุบัน),
- ทำ PDF ที่ปรับให้เหมาะกับการพิมพ์ และคิดหาวิธีแจกจ่ายที่ดีที่สุด

หลังจากนั้นฉันจะส่วนใหญ่แก้ข้อผิดพลาด และทำเพียงการแก้ไขเล็กน้อยที่สะท้อนการเปลี่ยนแปลงของเทคโนโลยีหรือความก้าวหน้าของอัลกอริทึมใหม่เท่านั้น รุ่น e-book/printed น่าจะวางจำหน่ายบนหลัก "pay what you want" และในทุกกรณี รุ่นเว็บจะมีให้ใช้อย่างเต็มรูปแบบออนไลน์เสมอ

**การจองล่วงหน้า / การสนับสนุนทางการเงินสำหรับหนังสือ.** เนื่องจากสัญชาติและสถานที่เกิดที่โชคร้ายของฉัน คุณไม่สามารถชำระเงินล่วงหน้าได้ — จนกว่าฉันจะหาวิธีที่ทั้งสอดคล้องกับมาตรการคว่ำบาตรระหว่างประเทศ ไม่สนับสนุน [สงคราม](https://en.wikipedia.org/wiki/2022_Russian_invasion_of_Ukraine) และจะไม่ทำให้ฉันต้องติดคุกเพราะการหลีกเลี่ยงภาษี

ดังนั้นไม่ต้องกังวล หากคุณต้องการสนับสนุนหนังสือเล่มนี้ เพียงแชร์และช่วยแก้การพิมพ์ผิดก็เพียงพอแล้ว

**การแปล.** เว็บไซต์มีฟังก์ชันแยกสำหรับสร้างและจัดการการแปล — และฉันได้ถูกติดต่อโดยคนดีหลายคนที่ยินดีแปลหนังสือเป็นภาษาอิตาลีและจีน (และฉันจะแปลบางส่วนด้วยตัวเองเป็นภาษารัสเซีย ซึ่งเป็นภาษาแม่ของฉัน)

อย่างไรก็ตาม เนื่องจากหนังสือยังมีการเปลี่ยนแปลงอยู่ อาจไม่ใช่ความคิดที่ดีที่สุดที่จะเริ่มแปลจนกว่าส่วนที่ 1 จะเสร็จ ถึงกระนั้นคุณถูกสนับสนุนอย่างยิ่งให้แปลบทความใดก็ได้และเผยแพร่ในบล็อกของคุณ — เพียงส่งลิงก์มาเพื่อให้เราสามารถรวมกลับเมื่อมีการแปลแบบรวมศูนย์เริ่มต้น

**"การแปล" เวอร์ชันรัสเซีย.** บทความที่ host ที่ [ru.algorithmica.org/cs/](https://ru.algorithmica.org/cs/) ไม่ใช่เรื่องการวิศวกรรมสมรรถนะขั้นสูง แต่ส่วนใหญ่เป็นอัลกอริทึมวิทยาการคอมพิวเตอร์คลาสสิก — โดยไม่กล่าวถึงวิธีเร่งพวกมันให้เร็วกว่าขีดจำกัด asymptotic complexity ข้อมูลส่วนใหญ่ที่นั่นไม่ unique และมีอยู่แล้วในภาษาอังกฤษที่อื่นบนอินเทอร์เน็ต ตัวอย่างเช่น [cp-algorithms.com](https://cp-algorithms.com/) ที่มีจิตวิญญาณคล้ายกัน

**การสอนการวิศวกรรมสมรรถนะในวิทยาลัย.** เป้าหมายหนึ่งของฉันในการเขียนหนังสือเล่มนี้คือเปลี่ยนวิธีที่วิทยาการคอมพิวเตอร์ — การออกแบบอัลกอริทึมให้แม่นยำ — ถูกสอนในวิทยาลัย ให้ฉันอธิบายเพิ่มเติมในเรื่องนี้

มีตำราสำคัญสองเล่มที่รายวิชาวิทยาการคอมพิวเตอร์ส่วนใหญ่สร้างขึ้น ทั้งสองเป็นตำราที่ยอดเยี่ยมอย่างไม่ต้องสงสัย แต่ [หนึ่ง](https://en.wikipedia.org/wiki/The_Art_of_Computer_Programming) อายุ 50 ปี และ [อีกเล่ม](https://en.wikipedia.org/wiki/Introduction_to_Algorithms) อายุ 30 ปี และ [คอมพิวเตอร์เปลี่ยนไปมาก](/hpc/complexity/hardware) นับตั้งแต่นั้น ความซับซ้อนแบบ asymptotic ไม่ใช่ปัจจัยตัดสินเดียวอีกต่อไป ในการออกแบบอัลกอริทึมเชิงปฏิบัติแบบสมัยใหม่ คุณเลือกแนวทางที่ใช้ความขนานหลายประเภทในฮาร์ดแวร์ได้ดีกว่าอีกทางหนึ่งที่ในทางทฤษฎีทำ raw operations น้อยกว่าในข้อมูลขนาดระดับกาแล็กซี

อย่างไรก็ตาม หลักสูตรวิทยาการคอมพิวเตอร์ในวิทยาลัยส่วนใหญ่ละเลยการเปลี่ยนแปลงนี้ทั้งหมด แม้จะมีรายวิชาที่ดีซึ่งมุ่งแก้ไข — เช่น "[Performance Engineering of Software Systems](https://ocw.mit.edu/courses/electrical-engineering-and-computer-science/6-172-performance-engineering-of-software-systems-fall-2018/)" จาก MIT, "[Programming Parallel Computers](https://ppc.cs.aalto.fi/)" จาก Aalto University และรายวิชานอกระบบการศึกษาแบบ Denis Bakhvalov's "[Performance Ninja](https://github.com/dendibakh/perf-ninja)" — แต่บัณฑิตวิทยาการคอมพิวเตอร์ส่วนใหญ่ยังมองฮาร์ดแวร์สมัยใหม่เหมือนสิ่งจากยุค 1990s

สิ่งที่ฉันจริง ๆ ต้องการบรรลุคือการสอนการวิศวกรรมสมรรถนะทันทีหลังจากการแนะนำอัลกอริทึม การเขียนตำราที่ครอบคลุมเล่มแรกของเรื่องนี้เป็นส่วนสำคัญของเรื่องนั้น และนี่คือเหตุผลที่ฉันรีบทำให้เสร็จภายในฤดูร้อน เพื่อให้วิทยาลัยสามารถนำไปใช้ในปีการศึกษาถัดไป แต่การสร้างรายวิชาใหม่ต้องการมากกว่านั้น: คุณต้องมีหลักสูตรที่สมดุล โครงสร้างพื้นฐานของรายวิชา สไลด์บรรยาย และงานปฏิบัติการ… ดังนั้นสำหรับบางเวลาหลังจากทำหนังสือหลักเสร็จ ฉันจะทำงานกับเนื้อหาและเครื่องมือสำหรับ *การสอน* การวิศวกรรมสมรรถนะ — และฉันตั้งตารอที่จะร่วมงานกับคนอื่นที่ต้องการทำให้มันเป็นจริงเช่นกัน


### ส่วนที่ 1: การวิศวกรรมสมรรถนะ

ส่วนแรกนี้ครอบคลุมพื้นฐานของสถาปัตยกรรมคอมพิวเตอร์และการปรับแต่งอัลกอริทึมแบบ single-threaded

ส่วนนี้จะพาผ่านหัวข้อหลักในการปรับแต่ง CPU เช่น caching, SIMD และ pipelining พร้อมตัวอย่างสั้น ๆ ใน C++ ตามด้วย case studies ขนาดใหญ่ที่เราโดยทั่วไปบรรลุ significant speedup เหนือ STL algorithm หรือ data structure บางอย่าง

นี่คือ planned table of contents:

```
0. Preface
1. Complexity Models
 1.1. Modern Hardware
 1.2. Programming Languages
 1.3. Models of Computation
 1.4. When to Optimize
2. Computer Architecture
 1.1. Instruction Set Architectures
 1.2. Assembly Language
 1.3. Loops and Conditionals
 1.4. Functions and Recursion
 1.5. Indirect Branching
 1.6. Machine Code Layout
 1.7. System Calls
 1.8. Virtualization
3. Instruction-Level Parallelism
 3.1. Pipeline Hazards
 3.2. The Cost of Branching
 3.3. Branchless Programming
 3.4. Instruction Tables
 3.5. Instruction Scheduling
 3.6. Throughput Computing
 3.7. Theoretical Performance Limits
4. Compilation
 4.1. Stages of Compilation
 4.2. Flags and Targets
 4.3. Situational Optimizations
 4.4. Contract Programming
 4.5. Non-Zero-Cost Abstractions
 4.6. Compile-Time Computation
 4.7. Arithmetic Optimizations
 4.8. What Compilers Can and Can't Do
5. Profiling
 5.1. Instrumentation
 5.2. Statistical Profiling
 5.3. Program Simulation
 5.4. Machine Code Analyzers
 5.5. Benchmarking
 5.6. Getting Accurate Results
6. Arithmetic
 6.1. Floating-Point Numbers
 6.2. Interval Arithmetic
 6.3. Newton's Method
 6.4. Fast Inverse Square Root
 6.5. Integers
 6.6. Integer Division
 6.7. Bit Manipulation
(6.8. Data Compression)
7. Number Theory
 7.1. Modular Inverse
 7.2. Montgomery Multiplication
(7.3. Finite Fields)
(7.4. Error Correction)
 7.5. Cryptography
 7.6. Hashing
 7.7. Random Number Generation
8. External Memory
 8.1. Memory Hierarchy
 8.2. Virtual Memory
 8.3. External Memory Model
 8.4. External Sorting
 8.5. List Ranking
 8.6. Eviction Policies
 8.7. Cache-Oblivious Algorithms
 8.8. Spacial and Temporal Locality
(8.9. B-Trees)
(8.10. Sublinear Algorithms)
(9.13. Memory Management)
9. RAM & CPU Caches
 9.1. Memory Bandwidth
 9.2. Memory Latency
 9.3. Cache Lines
 9.4. Memory Sharing
 9.5. Memory-Level Parallelism
 9.6. Prefetching
 9.7. Alignment and Packing
 9.8. Pointer Alternatives
 9.9. Cache Associativity
 9.10. Memory Paging
 9.11. AoS and SoA
10. SIMD Parallelism
 10.1. Intrinsics and Vector Types
 10.2. Moving Data
 10.3. Reductions
 10.4. Masking and Blending
 10.5. In-Register Shuffles
 10.6. Auto-Vectorization and SPMD
11. Algorithm Case Studies
 11.1. Binary GCD
(11.2. Prime Number Sieves)
 11.3. Integer Factorization
 11.4. Logistic Regression
 11.5. Big Integers & Karatsuba Algorithm
 11.6. Fast Fourier Transform
 11.7. Number-Theoretic Transform
 11.8. Argmin with SIMD
 11.9. Prefix Sum with SIMD
 11.10. Reading Decimal Integers
 11.11. Writing Decimal Integers
(11.12. Reading and Writing Floats)
(11.13. String Searching)
 11.14. Sorting
 11.15. Matrix Multiplication
12. Data Structure Case Studies
 12.1. Binary Search
 12.2. Static B-Trees
(12.3. Search Trees)
 12.4. Segment Trees
(12.5. Tries)
(12.6. Range Minimum Query)
 12.7. Hash Tables
(12.8. Bitmaps)
(12.9. Probabilistic Filters)
```

ในบรรดาสิ่งที่น่าตื่นเต้นที่เราจะเร่งความเร็ว:

- เร็วกว่า GCD ถึง 2 เท่า (เทียบกับ `std::gcd`)
- เร็วกว่า binary search ถึง 8-15 เท่า (เทียบกับ `std::lower_bound`)
- เร็วกว่า segment trees ถึง 5-10 เท่า (เทียบกับ Fenwick trees)
- เร็วกว่า hash tables ถึง 5 เท่า (เทียบกับ `std::unordered_map`)
- เร็วกว่า popcount ถึง 2 เท่า (เทียบกับการเรียก `popcnt` ซ้ำ ๆ)
- เร็วกว่า parsing series of integers ถึง 35 เท่า (เทียบกับ `scanf`)
- เร็วกว่า sorting ถึง ? เท่า (เทียบกับ `std::sort`)
- เร็วกว่า sum ถึง 2 เท่า (เทียบกับ `std::accumulate`)
- เร็วกว่า prefix sum ถึง 2-3 เท่า (เทียบกับ naive implementation)
- เร็วกว่า argmin ถึง 10 เท่า (เทียบกับ naive implementation)
- เร็วกว่า array searching ถึง 10 เท่า (เทียบกับ `std::find`)
- เร็วกว่า search tree ถึง 15 เท่า (เทียบกับ `std::set`)
- เร็วกว่า matrix multiplication ถึง 100 เท่า (เทียบกับ "for-for-for")
- การแยกตัวประกอบจำนวนเต็มขนาดคำ (word-size) ที่เหมาะสมที่สุด (~0.4ms ต่อจำนวนเต็ม 60 บิต)
- อัลกอริทึม Karatsuba ที่เหมาะสมที่สุด
- FFT ที่เหมาะสมที่สุด

ความยาว: 450-600 หน้า
วันที่เผยแพร่: ไตรมาสที่ 3 ของ 2022

### ส่วนที่ 2: อัลกอริทึมแบบขนาน

ความพร้อมกัน, แบบจำลองการทำงานแบบขนาน, การสลับบริบท, กรีนเธรด, รันไทม์แบบ concurrent, cache coherence, primitives สำหรับการซิงโครไนซ์, OpenMP, reductions, scans, list ranking, graph algorithms, lock-free data structures, heterogeneous computing, CUDA, kernels, warps, blocks, การคูณเมทริกซ์ และการจัดเรียง

ความยาว: 150-200 หน้า
วันที่เผยแพร่: 2023-2024?

### ส่วนที่ 3: การประมวลผลแบบกระจาย

เครือข่าย, การส่งข้อความ, แบบจำลอง actor, อัลกอริทึมที่ถูกจำกัดด้วยการสื่อสาร, primitives แบบกระจาย, all-reduce, MapReduce, การประมวลผลสตรีม, การวางแผน query, การจัดเก็บ, sharding, การบีบอัด, ฐานข้อมูลแบบกระจาย, ความสอดคล้อง, ความน่าเชื่อถือ, การจัดตารางเวลา, workflow engines และการประมวลผลคลาวด์

วันที่เผยแพร่: ??? (มีโอกาสเสร็จมากกว่าไม่เสร็จ)

### ส่วนที่ 4: ซอฟต์แวร์และฮาร์ดแวร์

LLVM IR, การปรับแต่งคอมไพลเลอร์และ back-end, interpreters, JIT-compilation, Cython, JAX, Numba, Julia, OpenCL, DPC++, oneAPI, XLA, (basic) Verilog, FPGAs, ASICs, TPUs และ AI accelerators อื่น ๆ

วันที่เผยแพร่: ??? (มีโอกาสไม่เสร็จมากกว่าเสร็จ)

### การขอบคุณ

หนังสือเล่มนี้ส่วนใหญ่อิงจาก blog posts, research papers, conference talks และผลงานอื่นที่เขียนโดยคนจำนวนมาก:

- [Agner Fog](https://agner.org/optimize/)
- [Daniel Lemire](https://lemire.me/en/#publications)
- [Andrei Alexandrescu](https://erdani.com/index.php/about/)
- [Chandler Carruth](https://twitter.com/chandlerc1024)
- [Wojciech Muła](http://0x80.pl/articles/index.html)
- [Malte Skarupke](https://probablydance.com/)
- [Travis Downs](https://travisdowns.github.io/)
- [Brendan Gregg](https://www.brendangregg.com/blog/index.html)
- [Andreas Abel](http://embedded.cs.uni-saarland.de/abel.php)
- [Jakob Kogler](https://cp-algorithms.com/)
- [Igor Ostrovsky](http://igoro.com/)
- [Steven Pigeon](https://hbfs.wordpress.com/)
- [Denis Bakhvalov](https://easyperf.net/notes/)
- [Paul Khuong](https://pvk.ca/)
- [Pat Morin](https://cglab.ca/~morin/)
- [Victor Eijkhout](https://www.tacc.utexas.edu/about/directory/victor-eijkhout)
- [Robert van de Geijn](https://www.cs.utexas.edu/~rvdg/)
- [Edmond Chow](https://www.cc.gatech.edu/~echow/)
- [Peter Cordes](https://stackoverflow.com/users/224132/peter-cordes)
- [Geoff Langdale](https://branchfree.org/)
- [Matt Kulukundis](https://twitter.com/JuvHarlequinKFM)
- [Georg Sauthoff](https://gms.tf/)
- [Danila Kutenin](https://danlark.org/author/kutdanila/)
- [Ivica Bogosavljević](https://johnysswlab.com/author/ibogi/)
- [Matt Pharr](https://pharr.org/matt/)
- [Jan Wassenberg](https://research.google/people/JanWassenberg/)
- [Marshall Lochbaum](https://mlochbaum.github.io/publications.html)
- [Pavel Zemtsov](https://pzemtsov.github.io/)
- [Gustavo Duarte](https://manybutfinite.com/)
- [Nyaan](https://nyaannyaan.github.io/library/)
- [Nayuki](https://www.nayuki.io/category/programming)
- [Konstantin](http://const.me/)
- [InstLatX64](https://twitter.com/InstLatX64)
- [ridiculous_fish](https://ridiculousfish.com/blog/)
- [Z boson](https://stackoverflow.com/users/2542702/z-boson)
- [Creel](https://www.youtube.com/c/WhatsACreel)

### ข้อจำกัดความรับผิดชอบ: การเลือกเทคโนโลยี

ตัวอย่างในหนังสือเล่มนี้ใช้ C++, GCC, x86-64, CUDA และ Spark แม้หลักการพื้นฐานที่ถ่ายทอดจะไม่เฉพาะเจาะจงกับพวกมัน

เพื่อให้รู้สึกสบายใจ ฉันไม่พอใจกับการเลือกเหล่านี้เลย: เทคโนโลยีเหล่านี้เพียงบังเอิญเป็นที่แพร่หลายและ stable มากที่สุดในขณะนั้น และดังนั้นมีประโยชน์ต่อผู้อ่านมากที่สุด ฉันจะเลือก C / Rust / [Carbon?](https://github.com/carbon-language/carbon-lang), LLVM, arm, OpenCL และ Dask ตามลำดับ อาจมีฉบับที่ 2 ที่ tech stack บางส่วนเปลี่ยน

## ที่มา

บทความต้นฉบับภาษาอังกฤษ: [Algorithms for Modern Hardware](https://github.com/algorithmica-org/algorithmica/blob/master/content/english/hpc/_index.md) — Sergey Slotin / Algorithmica — เงื่อนไขการเผยแพร่ส่วนภาษาอังกฤษอยู่ระหว่างขอยืนยัน ดู [สถานะสิทธิ์และเครดิต](/rights/)
