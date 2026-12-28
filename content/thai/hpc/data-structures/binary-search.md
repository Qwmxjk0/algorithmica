---
title: Binary Search
weight: 1
published: true
---

<!-- mention interpolation search and radix trees? -->

ขณะที่การปรับปรุง speed ของ user-facing applications เป็น end goal ของ performance engineering people ไม่ really get excited มากกว่า 5-10% improvements ในบาง databases. Yes นี่คือสิ่งที่ software engineers ได้รับค่าจ้าง แต่ optimizations ประเภทนี้ tend เป็น too intricate และ system-specific เพื่อ readily generalized ไป software อื่น

แทนที่ most fascinating showcases ของ performance engineering คือ multifold optimizations ของ textbook algorithms: ประเภทที่ everybody รู้และ deemed ซับซ้อนน้อยจนจะไม่ even เกิดขึ้น try เพื่อ optimize พวกมันในแรกที่ สิ optimizations เหล่านี้ง่ายและ instructive และสามารถ adopted ที่อื่นมาก ท่วม surprisingly ไม่ rare เท่าที่คุณคิด

<!-- Yet with remarkable periodicity things can be optimized to ridiculous levels of performance. -->

ในส่วนนี้เร focus บนหนึ่ง algorithm พื้นฐานดังกล่าว — *binary search* — และ implement สอง variants ของมันที่ depending บน problem size เป็นขึ้นถึง 4x เร็วกว่า `std::lower_bound` xid ยังคง under เพียง 15 lines of code

first algorithm achieves สิ่งนี้โดยการ removing [branches](/hpc/pipelining/branching) และ second ยัง optimize memory layout เพื่อ achieve better [cache system](/hpc/cpu-cache) performance สิ่งนี้ technically disqualifies มันจาก being drop-in replacement สำหรับ `std::lower_bound` เนื่องจากมัน needs to permute elements ของ array ก่อนที่จะสามารถ start answering queries — แต่ฉันไม่สามารถจำได้ lots of scenarios ที่คุณได้ sorted array แต่ไม่สามารถ afford spend linear time บน preprocessing

<!--

- *Branchless binary search* ที่ขึ้นถึง 3x เร็วกว่าใน *small* arrays และสามารถ act เป็น drop-in replacement ให้ `std::lower_bound`.
- *Eytzinger binary search* ที่ rearranges elements ของ sorted array ใน cache-friendly way ก็ 3x เร็วกว่าใน small arrays และ 2x เร็วกว่าใน large arrays.

-->

the usual disclaimer: CPU เป็น [Zen 2](https://www.7-cpu.com/cpu/Zen2.html), RAM เป็น [DDR4-2666](/hpc/cpu-cache) และ compiler ที่เรจะใช้โดย default เป็น Clang 10 performance บนเครื่องของคุณอาจแตกต่าง ดังนั้นฉัน highly encourage [ไปและทดสอบ](https://godbolt.org/z/14rd5Pnve) ด้วยตัวเอง

<!--

มัน performs สlightly worse บน array sizes ที่ fit lower layers ของ cache แต่ใน low-bandwidth environments มันสามารถเร็วขึ้นถึง 3x (หรือ 7x เร็วกว่า `std::lower_bound`). GCC sucked ในทุก benchmarks ดังนั้นเรจะ mostly ใช้ Clang (10.0). CPU เป็น Zen 2 แม้ results ควร transferable ไป platforms อื่น ๆ รวม most Arm-based chips.

CPU เป็น Zen 2 และ as always results เป็น bit architecture dependent แม้ results ควร transferable ไป platforms อื่น ๆ รวม most Arm-based chips.

นี่เป็น large article ซึ่งจะ turn เป็น multi-hour read. หากคุณ comfortable reading [intrinsic](/hpc/simd/intrinsics)-heavy code โดยไม่มี context ใด ๆ คุณสามารถ skim ผ่านแรกสี่ implementations และ jump ตรงไป last section.

Build up understanding gradually แต่คุณสามารถ skip พวกมัน.

-->

## Binary Search

<!--

For our benchmark, we create an array of random integers of size `n` and sort it. Then, each implementations can do some preprocessing:

```c++
void prepare(int *a, int n);
int lower_bound(int x);
```

Already sorted array `t` ของขนาด `n`.

เรกำลังจะ create array ที่ชื่อ `a` ไป array ที่ชื่อ `t`.

-->

นี่คือ standard way ของ searching สำหรับแรก element ที่ไม่น้อยกว่า `x` ใน sorted array `t` ของ `n` integers ที่คุณสามารถ find ในบาง introductory computer science textbook:

```c++
int lower_bound(int x) {
    int l = 0, r = n - 1;
    while (l < r) {
        int m = (l + r) / 2;
        if (t[m] >= x)
            r = m;
        else
            l = m + 1;
    }
    return t[l];
}
```

<!-- We maintain the indices of first and the last element that may be the answer, compare the element the middle he search interval by half depending how the comparison went. Beautiful in its simplicity. -->

Find middle element ของ search range, compare มันกับ `x`, shrink range ครึ่งหนึ่ง สวยในความเรียบง่ายของมัน

similar approach employed โดย `std::lower_bound` ยกเว้นว่ามันต้องการ generic มากขึ้นเพื่อ support containers ที่มี non-random-access iterators และดังนั้นใช้ first element และขนาดของ search interval แทนที่จะ two ของ ends ของมัน เพื่อจุดประสงค์นี้ implementations จากทั้ง [Clang](https://github.com/llvm-mirror/libcxx/blob/78d6a7767ed57b50122a161b91f59f19c9bd0d19/include/algorithm#L4169) และ [GCC](https://github.com/gcc-mirror/gcc/blob/d9375e490072d1aae73a93949aa158fcd2a27018/libstdc%2B%2B-v3/include/bits/stl_algobase.h#L1023) ใช้ metaprogramming monstrosity นี้:

```c++
template <class _Compare, class _ForwardIterator, class _Tp>
_LIBCPP_CONSTEXPR_AFTER_CXX17 _ForwardIterator
__lower_bound(_ForwardIterator __first, _ForwardIterator __last, const _Tp& __value_, _Compare __comp)
{
    typedef typename iterator_traits<_ForwardIterator>::difference_type difference_type;
    difference_type __len = _VSTD::distance(__first, __last);
    while (__len != 0)
    {
        difference_type __l2 = _VSTD::__half_positive(__len);
        _ForwardIterator __m = __first;
        _VSTD::advance(__m, __l2);
        if (__comp(*__m, __value_))
        {
            __first = ++__m;
            __len -= __l2 + 1;
        }
        else
            __len = __l2;
    }
    return __first;
}
```

If the compiler is successful in removing the abstractions, it compiles to roughly the same machine code and yields roughly the same average latency, which [expectedly](/hpc/cpu-cache/latency) grows with the array size:

![](../img/search-std.svg)

Since most people don't implement binary search by hand, we will use `std::lower_bound` from Clang as the baseline.

### The Bottleneck

Before jumping to the optimized implementations, let's briefly discuss why binary search is slow in the first place.

If you run `std::lower_bound` with [perf](/hpc/profiling/events), you'll see that it spends most of its time on a [conditional jump](/hpc/architecture/loops) instruction:

```nasm
       │35:   mov    %rax,%rdx
  0.52 │      sar    %rdx
  0.33 │      lea    (%rsi,%rdx,4),%rcx
  4.30 │      cmp    (%rcx),%edi
 65.39 │    ↓ jle    b0
  0.07 │      sub    %rdx,%rax
  9.32 │      lea    0x4(%rcx),%rsi
  0.06 │      dec    %rax
  1.37 │      test   %rax,%rax
  1.11 │    ↑ jg     35
```

This [pipeline stall](/hpc) stops the search from progressing, and it is mainly caused by two [factors](/hpc/pipelining/hazards):

- We suffer a *control hazard* because we have a [branch](/hpc/pipelining/branching) that is impossible to predict (queries and keys are drawn independently at random), and the processor has to halt for 10-15 cycles to flush the pipeline and fill it back on each branch mispredict.
- We suffer a *data hazard* because we have to wait for the preceding comparison to complete, which in turn waits for one of its operands to be fetched from the memory — and it [may take](/hpc/cpu-cache/latency) anywhere between 0 and 300 cycles, depending on where it is located.

Now, let's try to get rid of these obstacles one by one.

## Removing Branches

We can replace branching with [predication](/hpc/pipelining/branchless). To make the task easier, we can adopt the STL approach and rewrite the loop using the first element and the size of the search interval (instead of its first and last element):

```c++
int lower_bound(int x) {
    int *base = t, len = n;
    while (len > 1) {
        int half = len / 2;
        if (base[half - 1] < x) {
            base += half;
            len = len - half;
        } else {
            len = half;
        }
    }
    return *base;
}
```

Note that, on each iteration, `len` is essentially just halved and then either floored or ceiled, depending on how the comparison went. This conditional update seems unnecessary; to avoid it, we can simply say that it's always ceiled:

```c++
int lower_bound(int x) {
    int *base = t, len = n;
    while (len > 1) {
        int half = len / 2;
        if (base[half - 1] < x)
            base += half;
        len -= half; // = ceil(len / 2)
    }
    return *base;
}
```

This way, we only need to update the first element of the search interval with a [conditional move](/hpc/pipelining/branchless) and halve its size on each iteration:

```c++
int lower_bound(int x) {
    int *base = t, len = n;
    while (len > 1) {
        int half = len / 2;
        base += (base[half - 1] < x) * half; // will be replaced with a "cmov"
        len -= half;
    }
    return *base;
}
```

<!-- pre-compute base pointer for next iteration? -->

สังเกตว่า loop นี้ไม่ always equivalent ให้ standard binary search เนื่องจากมัน always rounds *up* ขนาดของ search interval มัน accesses slightly different elements และอาจ pกว่าที่ต้องการ นอกจาก simplifying computations บนแต่ละ iteration มันยังทำให้จำนวน iterations constant หาก array size คงที่ removing branch mispredictions ทั้งหมด

As typical สำหรับ predication trick นี้ very fragile ไป compiler optimizations — Depending บน compiler และ how function ถูก invoked มันอาจ still leave branch หรือ generate suboptimal code มัน works ดีบน Clang 10 yielding 2.5odo: update numbers -->

<!-- todo: update numbers -->

![](../img/search-branchless.svg)

one interesting detail คือ มัน performs แย่กว่าบน large arrays มัน seems weird: total delay ถูก dominated โดย RAM latency และเนื่องจากมัน does roughly same memory accesses เป็น standard binary search มันควร roughly same หรือแม้ slightly ดีกว่า

The real question you need to ask is not why the branchless implementation is worse but why the branchy version is better. It happens because when you have branching, the CPU can [speculate](/hpc/pipelining/branching) on one of the branches and start fetching either the left or the right key before it can even confirm that it is the right one — which effectively acts as implicit [prefetching](/hpc/cpu-cache/prefetching).

For the branchless implementation, this doesn't happen, as `cmov` is treated as every other instruction, and the branch predictor doesn't try to peek into its operands to predict the future. To compensate for this, we can prefetch the data in software by explicitly requesting the left and right child key:

```c++
int lower_bound(int x) {
    int *base = t, len = n;
    while (len > 1) {
        int half = len / 2;
        len -= half;
        __builtin_prefetch(&base[len / 2 - 1]);
        __builtin_prefetch(&base[half + len / 2 - 1]);
        base += (base[half - 1] < x) * half;
    }
    return *base;
}
```

<!-- todo: rerun this too -->

With prefetching, the performance on large arrays becomes roughly the same:

![](../img/search-branchless-prefetch.svg)

The graph still grows faster as the branchy version also prefetches "grandchildren," "great-grandchildren," and so on — although the usefulness of each new speculative read diminishes exponentially as the prediction is less and less likely to be correct.

In the branchless version, we could also fetch ahead by more than one layer, but the number of fetches we'd need also grows exponentially. Instead, we will try a different approach to optimize memory operations.

## Optimizing the Layout

The memory requests we perform during binary search form a very specific access pattern:

![](../img/binary-search.png)

How likely is it that the elements on each request are cached? How good is their [data locality](/hpc/external-memory/locality)?

- *Spatial locality* seems to be okay for the last 3 to 4 requests that are likely to be on the same [cache line](/hpc/cpu-cache/cache-lines) — but all the previous requests require huge memory jumps.
- *Temporal locality* seems to be okay for the first dozen or so requests — there aren't that many different comparison sequences of this length, so we will be comparing against the same middle elements over and over, which are likely to be cached.

To illustrate how important the second type of cache sharing is, let's try to pick the element we will compare to on each iteration randomly among the elements of the search interval, instead of the middle one:

```c++
int lower_bound(int x) {
    int l = 0, r = n - 1;
    while (l < r) {
        int m = l + rand() % (r - l);
        if (t[m] >= x)
            r = m;
        else
            l = m + 1;
    }
    return t[l];
}
```

[Theoretically](#appendix-random-binary-search), this randomized binary search is expected to do 30-40% more comparisons than the normal one, but on a real computer, the running time goes ~6x on large arrays:

![](../img/search-random.svg)

This isn't just caused by the `rand()` call being slow. You can clearly see the point on the L2-L3 boundary where memory latency outweighs the random number generation and [modulo](/hpc/arithmetic/division). The performance degrades because all of the fetched elements are unlikely to be cached and not just some small suffix of them.

Another potential negative effect is that of [cache associativity](/hpc/cpu-cache/associativity). If the array size is a multiple of a large power of two, then the indices of these "hot" elements will also be divisible by some large powers of two and map to the same cache line, kicking each other out. For example, binary searching over arrays of size $2^{20}$ takes about ~360ns per query while searching over arrays of size $(2^{20} + 123)$ takes ~300ns — a 20% difference. There are [ways](https://en.wikipedia.org/wiki/Fibonacci_search_technique) to fix this problem, but to not get distracted from more pressing matters, we are just going to ignore it: all array sizes we use are in the form of $\lfloor 1.17^k \rfloor$ for integer $k$ so that any cache side effects are unlikely.

real question ที่คุณต้องถามไม่ใช่ทำไม branchless implementation แย่กว่า แต่ทำไม branchy version ดีกวave branching CPU สามารถ [speculate](/hpc/pipelining/branching) บนหนึ่งของ branches และ start fetching หรือ left หรืd elements ด้วยกัน ตัวอย่างเช่น เร likely store element $\lfloor n/2 \rfloor$ ซึ่งเร request แรกสิ่งบนแต่ละ query ใน same cache line กับ $\lfloor n/2 \rfloor + 1$ ซึ่งเร almost never request

<!--  (sometimes literally never — if it is the first element in a search range of three, and it is indeed the lower bound, we just compare against the middle and deduce it has to be the first element without ever even fetching it) — this is not true -->

นี่คือ heatmap ที่ visualizing expected frequency ของ comparisons สำหรับ 31-element array:

![](../img/binary-heat.png)

So, ideally, we'd want a memory layout where hot elements are grouped with hot elements, and cold elements are grouped with cold elements. And we can achieve this if we permute the array in a more cache-friendly way by renumbering them. The numeration we will use is actually half a millennium old, and chances are, you already know it.

### Eytzinger Layout

**Michaël Eytzinger** is a 16th-century Austrian nobleman known for his work on genealogy, particularly for a system for numbering ancestors called *ahnentafel* (German for "ancestor table").

Ancestry mattered a lot back then, but writing down that data was expensive. *Ahnentafel* allows displaying a person's genealogy compactly, without wasting extra space by drawing diagrams.

น lists คน direct ancestors ใน fixed sequence ของ ascent แรก คนเอง list เป็นหมายเลข 1 และจากนั้น recursively สำหรับแต่ละคน numbered $k$ father ของพวกเข list เป็น $2k$ และ mother เป็น $(2k+1)$

นี่คือ example สำหรับ [Paul I](https://en.wikipedia.org/wiki/Paul_I_of_Russia) great-grandson ของ [Peter the Great](https://en.wikipedia.org/wiki/Peter_the_Great):

1. Paul I
2. Peter III (Paul's father)
3. [Catherine II](https://en.wikipedia.org/wiki/Catherine_the_Great) (Paul's mother)
4. Charles Frederick (Peter's father, Paul's paternal grandfather)
5. Anna Petrovna (Peter's mother, Paul's paternal grandmother)
6. Christian August (Catherine's father, Paul's maternal grandfather)
7. Johanna Elisabeth (Catherine's mother, Paul's maternal grandmother)

Apart จาก being compact มันมี nice properties บางอย่าง เช่น ว่า all even-numbered persons เป็น male และ all odd-numbered (possibly ยกเว้น 1) เป็น female นอกจากนี้ยังสามารถ find number ของ particular ancestor เพียง knowing genders ของ descendants ของพวกเข ตัวอย่างเช่น Peter the Great's bloodline เป็น Paul I → Peter III → Anna Petrovna → Peter the Great ดังนั้น number ของเขาควร $((1 \times 2) \times 2 + 1) \times 2 = 10$

**In computer science** enumeration นี้ widely used สำหรับ implicit (pointer-free) implementations ของ heaps, segment trees และ other binary tree structures — ที่แทนที่จะ names มัน stores underlying array items

นี่คือ how layout นี้ looks เมื่อ applied กับ binary search:

![Note that the tree is slightly imbalanced (because of the last layer is continuous)](../img/eytzinger.png)

When searching in this layout, we just need to start from the first element of the array, and then on each iteration jump to either $2 k$ or $(2k + 1)$, depending on how the comparison went:

![](../img/eytzinger-search.png)

คุณสามารถ immediately see ว่าสิ่ง temporal locality ของมันดีกว่าl) เนื่องจาก elements ที่ closer ไป root ยิ่ง closer ไป beginning ของ array และดังนั้น more likely fetched จาก cache

![](../img/eytzinger-heat.png)

อีกวิธีที่จะดูมันคือ เร write ทุก even-indexed element ไป end ของ ne-indexed element ของ remaining ones ทันทีก่อนพวกมัน แลป็นแรก element

### Construction

เพื่อ construct Eytzinger array เรสามารถทำสิ่งนี้ even-odd [filtering](/hpc/simd/shuffling/#permutations-and-lookup-tables) $O(\log n)$ ครั้ง — และบางทีนี้อาจ fastest approach — แต่เพื่อ brevity เรจะแทนที่จะ build มันโดย traversing original search tree:

```c++
int a[n], t[n + 1]; // the original sorted array and the eytzinger array we build
//              ^ we need one element more because of one-based indexing

void eytzinger(int k = 1) {
    static int i = 0; // <- careful running it on multiple arrays
    if (k <= n) {
        eytzinger(2 * k);
        t[k] = a[i++];
        eytzinger(2 * k + 1);
    }
}
```

function นี้ takes current node number `k` recursively writes ออก elements ทั้งหมดไป left ของ middle ของ search interval writes out current element ที่เรจะ compare ด้วย และจากนั้น recursively writes out elements ทั้งหมดไป right มัน seems บิต compว่ามัน works คุณแค่ต้องการ three observations:

- มัน writes chínhข `n` elements เนื่องจากเรา enter body ของ `if` สำหรับแต่ละ `k` จาก `1` ไป `n` เพียงครั้งเดียว
- มัน writes out sequential elements จาก original array เนื่องจากมัน increments `i` pointer ทุกครั้ง
- เมื่อเรา write element ที่ node `k` เรจะ already writes elements ทั้งหมดไป left ของมัน (ช่อง `i` ต่อเนื่อง)

despite being recursive มัน actually ค่อนข้าง ential และ memory writes เป็นเพียงใน $O(\log n)$ different memory blocks ในแต่ละขณะ Maintaining permutation เป็น ทั้ง logically และ computationally harder เพื่อ maintain: adding element ไป sorted array เพียงต้อง shifting suffix ของ elements ของมันหนึ่งตำแหน่งไปทางขวา ในขณะที่ Eytzinger array practically ต้อง rebuild จาก scratch

สังเกตว่า traversal นี้และ resulting permutation ไม่ chínhข equivalence ให้ "tree" ของ vanilla binary search: ตัวอย่างเช่น left child subtree อาจ larger กว่า right child subtree — up to twice as largeงจาก both approaches ผลลัพธ์เป็น same $\lceil \log_2 n \rceil$ tree depth

นอกจากนี้ยังสังเกตว่า Eytzinger array เป็น one-indexed — สิ่งนี้จะ important สำหรับ performance ในภายหลัง คุณสามารถ put ใน zeroth element ค่า ที่คุณต้องการ return ในกรณีที่ lower bound ไม่ exists (similar กับ `a.end()` สำหรับ `std::lower_bound`)

### Search Implementation

ตอนนี้เรสามารถ descend array นี้โดย only indices: เรแค่ start กับ $k=1$ และ execute $k := 2k$ หากเรต้องไป left และ $k := 2k + 1$ หากเรต้องไป right เรไม่ even ต้อง store และ recalculate search boundaries อีกต่อไป ความ simplicity นี้ยัง lets เรหลีกเลี่ยง branching:

```c++
int k = 1;
while (k <= n)
    k = 2 * k + (t[k] < x);
```

only problem arises เมื่อเร need restore index ของ resulting element เนื่องจาก `k` ไม่ directly point ไปมัน พิจารณา example นี้ (its corresponding tree listed ข้างบน):

<!--
    array:  0 1 2 3 4 5 6 7 8 9                           
1st range:  -------------------  k := 1                    
2nd range:  -------------        k := 2*k     = 2   (6 ≥ 3)
3rd range:  -------              k := 2*k     = 4   (3 ≥ 3)
4th range:      ---              k := 2*k + 1 = 9   (1 < 3)
5th range:        -              k := 2*k + 1 = 19  (2 < 3)
-->

<pre class='center-pre'>
    array:  0 1 2 3 4 5 6 7 8 9                            
eytzinger:  <u>6</u> <u>3</u> 7 <u>1</u> 5 8 9 0 <u>2</u> 4                            
1st range:  ------------?------  k := 2*k     = 2   (6 ≥ 3)
2nd range:  ------?------        k := 2*k     = 4   (3 ≥ 3)
3rd range:  --?----              k := 2*k + 1 = 9   (1 < 3)
4th range:      ?--              k := 2*k + 1 = 19  (2 < 3)
5th range:        !                                        
</pre>

<!-- do we need the last comparison? -->

Here we query the array of $[0, …, 9]$ for the lower bound of $x=3$. We compare it against $6$, $3$, $1$, and $2$, go left-left-right-right, and end up with $k = 19$, which isn't even a valid array index.

trick คือ notice ว่า เว้นแต่ answer เป็น last element ของ array เร compare `x` กับมันที่ some point และหลังจาก we've learned ว่ามันไม่ น้อยกว่า `x` เร go left เพียงครั้งเดียว และจากนั้น keep go (เนื่องจากเรจะ only be comparing `x` กับ lesser elements) ดังนั้นเพื่อ restore answer เรแค่ต้อง "cancel" some number ของ right turns และอีกหนึ่ง

นี้สามารถ done ใน elegant way โดย observing ว่า right turns ถูก recorded ใน binary representation ของ `k` เป็น 1-bits และดังนั้นเรแค่ต้อง find จำนวนของ trailing 1s ใน binary representation และ right-shift `k` โดย chínhข จำนวนบิตนั้น บวกหนึ่ง เพื่อทำสิ่งนี้เรสามารถ invert number (`~k`) และ call "find first set" instruction:

```c++
int lower_bound(int x) {
    int k = 1;
    while (k <= n)
        k = 2 * k + (t[k] < x);
    k >>= __builtin_ffs(~k);
    return t[k];
}
```

We run it, and… well, it doesn't look *that* good:

![](../img/search-eytzinger.svg)

latency บน smaller arrays บน par กับ branchless binary search impleming เนื่องจากมันแค่สอง lines of code — แต่ starts taking off มาก sooner เหตุผลคือ Eytzinger binary search ไม่ได้รับประโยชน์ของ spatial locality: last 3-4 elements ที่เรา compare กับ ไม่ใน same cache line อีกต่อไป และเรต้อง fetch พวกมันแยกกัน

if you think เกี่ยวกับมันลึกคุณอาจ object ว่า improved temporal locality ควร compensate สำหรับสิ่งนั้น ก่อน เรใช้เพียงประมาณ $\frac{1}{16}$-th ของ cache line เพื่อเก็บหนึ่ง hot element และตอนนี้เราใช้ทั้งหมดของมัน ดังนั้น effective cache size มากขึ้นโดย factor ของ 16 ซึ่ง lets เร cover $\log_2 16 = 4$ more first requests

แต่ถ้าคุณคิดเกี่ยวกับมันมากขึ้น คุณเข้าใจว่าสิ่งนี้ไม่ enough compensation. Caching ของ other 15 elements ไม่ comrdware prefetcher สามารถ fetch neighboring cache lines ของ requests ของเรา หากสิ่งนี้เป็นหนึ่งของ last requests ของเรา rest ของสิ่งที่เรจะ reading จะ probably cached elements ดังนั้น actually last 6-7 accesses likely cached ไม่ 3-4

มัน seems เร did overall stupid thing switching ไป layout นี้ แต่มีวิธีที่จะ make มัน worthwhile

### Prefetching

เพื่อ hide memory latency เรสามารถใช้ software prefetching คล้ายกับ howissue สอง separate prefetch instructions สำหรับ left และ right child nodes เรสามารถ notice ว่าพวกมันเป็น neighbors ใน Eytzinger array: หนึ่งมี index $2 k$ และอีก $(2k + 1)$ ดังนั้น they likely ใน same cache line และเรสามารถใช้เพียงหนึ่ง instruction

observation นี้ extends ไป grand-children ของ node `k` — พวกมันยังเก็บ sequentially:

```
2 * 2 * k           = 4 * k
2 * 2 * k + 1       = 4 * k + 1
2 * (2 * k + 1)     = 4 * k + 2
2 * (2 * k + 1) + 1 = 4 * k + 3
```

<!--
\begin{aligned}
   2 \cdot 2 \cdot k       &= 4 \cdot k
\\ 2 \cdot 2 \cdot k + 1   &= 4 \cdot k + 1
\\ 2 \cdot (2 \cdot k) + 1 &= 4 \cdot k + 2
\\ 2 \cdot (2 \cdot k + 1) + 1 &= 4 \cdot k + 3
\end{aligned}
-->

Their cache line can also be fetched with one instruction. Interesting… what if we continue this, and instead of fetching direct children, we fetch ahead as many descendants as we can cramp into one cache line? That would be $\frac{64}{4} = 16$ elements, our great-great-grandchildren with indices from $16k$ to $(16k + 15)$.

ตอนนี้ หากเร prefetch เพียงหนึ่งใน 16 elements เหล่านั้น เรprobably เพียงได้ some แต่ไม่ all ของพวกมัน เนื่องจากพวกมันอาจ cross cache line boundary เรสามารถ prefetch แรก *and* last element แต่เพื่อ get away กับเพียงหนึ่ง memory request เรต้อง notice ว่า index ของแรก element $16k$ เป็นหารด้วย $16$ ลงตัว ดังนั้น memory address ของมันจะเป็น base address ของ array บวก something ที่หารด้วย $16 \cdot 4 = 64$ ลงตัว ซึ่งเป็น cache line size. หาก array จะ begin บน cache line แล้ว elements เหล่านี้ $16$ great-great-grandchildren จะ guaranteed อยู่บน single cache line ซึ่งเป็น just สิ่งที่เรต้องการ

ดังนั้นเรต้องการเพียง [align](/hpc/cpu-cache/alignment) array:

```c++
t = (int*) std::aligned_alloc(64, 4 * (n + 1));
```

And then prefetch the element indexed $16 k$ on each iteration:

```c++
int lower_bound(int x) {
    int k = 1;
    while (k <= n) {
        __builtin_prefetch(t + k * 16);
        k = 2 * k + (t[k] < x);
    }
    k >>= __builtin_ffs(~k);
    return t[k];
}
```

The performance on large arrays improves 3-4x from the previous version and ~2x compared to `std::lower_bound`. Not bad for just two more lines of code:

![](../img/search-eytzinger-prefetch.svg)

Essentially, what we do here is hide the latency by prefetching four steps ahead and overlapping memory requests. Theoretically, if the compute didn't matter, we would expect a ~4x speedup, but in reality, we get a somewhat more moderate speedup.

We can also try to prefetch further than that four steps ahead, and we don't even have to use more than one prefetch instruction for that: we can try to request only the first cache line and rely on the hardware to prefetch its neighbors. This trick may or may not improve actual performance — depends on the hardware:

```c++
__builtin_prefetch(t + k * 32);
```

Also, note that the last few prefetch requests are actually not needed, and in fact, they may even be outside the memory region allocated for the program. On most modern CPUs, invalid prefetch instructions get converted into no-ops, so it isn't a problem, but on some platforms, this may cause a slowdown, so it may make sense, for example, to split off the last ~4 iterations from the loop to try to remove them.

This prefetching technique allows us to read up to four elements ahead, but it doesn't really come for free — we are effectively trading off excess memory [bandwidth](/hpc/cpu-cache/bandwidth) for reduced [latency](/hpc/cpu-cache/latency). If you run more than one instance at a time on separate hardware threads or just any other memory-intensive computation in the background, it will significantly [affect](/hpc/cpu-cache/sharing) the benchmark performance.

But we can do better. Instead of fetching four cache lines at a time, we could fetch four times *fewer* cache lines. And in the [next section](/hpc/data-structures/s-tree), we will explore the approach.

<!--

But that was a small detour. Let's get back to optimizing for *large* arrays.

[Part 2](https://algorithmica.org/en/b-tree) explores efficient implementation of implicit static B-trees in bandwidth-constrained environment.

-->

### Removing the Last Branch

Just one finishing touch: did you notice the bumpiness of the Eytzinger search? This isn't random noise — let's zoom in:

![](../img/search-eytzinger-small.svg)

The latency is ~10ns higher for the array sizes in the form of $1.5 \cdot 2^k$. These are mispredicted branches from the loop itself — the last branch, to be exact. When the array size is far from a power of two, it is hard to predict whether the loop will make $\lfloor \log_2 n \rfloor$ or $\lfloor \log_2 n \rfloor + 1$ iterations, so we have a 50% chance to suffer exactly one branch mispredict.

One way to address it is to pad the array with infinities to the closest power of two, but this wastes memory. Instead, we get rid of that last branch by always executing a constant minimum number of iterations and then using predication to optionally make the last comparison against some dummy element — that is guaranteed to be less than $x$ so that its comparison will be canceled:

```c++
t[0] = -1; // an element that is less than x
iters = std::__lg(n + 1);

int lower_bound(int x) {
    int k = 1;

    for (int i = 0; i < iters; i++)
        k = 2 * k + (t[k] < x);

    int *loc = (k <= n ? t + k : t);
    k = 2 * k + (*loc < x);

    k >>= __builtin_ffs(~k);

    return t[k];
}
```

The graph is now smooth, and on small arrays, it is just a couple of cycles slower than the branchless binary search:

![](../img/search-eytzinger-branchless.svg)

Interestingly, now GCC fails to replace the branch with `cmov`, but Clang doesn't. 1-1.

### Appendix: Random Binary Search

By the way, finding the exact expected number of comparisons for random binary search is quite an interesting math problem in and of itself. Try solving it yourself first!

The way to compute it *algorithmically* is through dynamic programming. If we denote $f_n$ as the expected number of comparisons to find a random lower bound on a search interval of size $n$, it can be calculated from the previous $f_n$ by considering all the $(n - 1)$ possible splits:

$$
f_n = \sum_{l = 1}^{n - 1} \frac{1}{n-1} \cdot \left( f_l \cdot \frac{l}{n} + f_{n - l} \cdot \frac{n - l}{n} \right) + 1
$$

Directly applying this formula gives us an $O(n^2)$ algorithm, but we can optimize it by rearranging the sum like this:

$$
\begin{aligned}
f_n &= \sum_{i = 1}^{n - 1} \frac{ f_i \cdot i + f_{n - i} \cdot (n - i) }{ n \cdot (n - 1) } + 1
\\  &= \frac{2}{n \cdot (n - 1)} \cdot \sum_{i = 1}^{n - 1} f_i \cdot i + 1
\end{aligned}
$$

To update $f_n$, we only need to calculate the sum of $f_i \cdot i$ for all $i < n$. To do that, let's introduce two new variables:

$$
g_n = f_n \cdot n,
\;\;
s_n = \sum_{i=1}^{n} g_n
$$

Now they can be sequentially calculated as:

$$
\begin{aligned}
g_n &= f_n \cdot n
     = \frac{2}{n-1} \cdot \sum_{i = 1}^{n - 1} g_i + n
     = \frac{2}{n - 1} \cdot s_{n - 1} + n
\\ s_n &= s_{n - 1} + g_n
\end{aligned}
$$

This way we get an $O(n)$ algorithm, but we can do even better. Let's substitute $g_n$ in the update formula for $s_n$:

$$
\begin{aligned}
s_n &= s_{n - 1} + \frac{2}{n - 1} \cdot s_{n - 1} + n
\\  &= (1 + \frac{2}{n - 1}) \cdot s_{n - 1} + n
\\  &= \frac{n + 1}{n - 1} \cdot s_{n - 1} + n
\end{aligned}
$$

<!-- todo: can we simplify the proof and get rid of r? -->

The next trick is more complicated. We define $r_n$ like this:

$$
\begin{aligned}
r_n &= \frac{s_n}{n}
\\  &= \frac{1}{n} \cdot \left(\frac{n + 1}{n - 1} \cdot s_{n - 1} + n\right)
\\  &= \frac{n + 1}{n} \cdot \frac{s_{n - 1}}{n - 1} + 1
\\  &= \left(1 + \frac{1}{n}\right) \cdot r_{n - 1} + 1
\end{aligned}
$$

We can substitute it into the formula we got for $g_n$ before:

$$
g_n = \frac{2}{n - 1} \cdot s_{n - 1} + n = 2 \cdot r_{n - 1} + n
$$

Recalling that $g_n = f_n \cdot n$, we can express $r_{n - 1}$ using $f_n$:

$$
f_n \cdot n = 2 \cdot r_{n - 1} + n
\implies
r_{n - 1} = \frac{(f_n - 1) \cdot n}{2}
$$

Final step. We've just expressed $r_n$ through $r_{n - 1}$ and $r_{n - 1}$ through $f_n$. This lets us express $f_{n + 1}$ through $f_n$:

$$
\begin{aligned}
&&\quad r_n &= \left(1 + \frac{1}{n}\right) \cdot r_{n - 1} + 1
\\ &\Rightarrow & \frac{(f_{n + 1} - 1) \cdot (n + 1)}{2} &= \left(1 + \frac{1}{n}\right) \cdot \frac{(f_n - 1) \cdot n}{2} + 1
\\ &&&= \frac{n + 1}{2} \cdot (f_n - 1) + 1
\\ &\Rightarrow & (f_{n + 1} - 1) &= (f_{n} - 1) + \frac{2}{n + 1}
\\ &\Rightarrow &f_{n + 1} &= f_{n} + \frac{2}{n + 1}
\\ &\Rightarrow &f_{n} &= f_{n - 1} + \frac{2}{n}
\\ &\Rightarrow &f_{n} &= \sum_{k = 2}^{n} \frac{2}{k}
\end{aligned}
$$

The last expression is double the [harmonic series](https://en.wikipedia.org/wiki/Harmonic_series_(mathematics)), which is well known to approximate $\ln n$ as $n \to \infty$. Therefore, the random binary search will perform $\frac{2 \ln n}{\log_2 n} = 2 \ln 2 \approx 1.386$ more comparisons compared to the normal one.

### Acknowledgements

Thanks to Marshall Lochbaum for [providing](https://github.com/algorithmica-org/algorithmica/issues/57) the proof for the random binary search. No way I could do it myself.

I also stole these lovely layout visualizations from some blog a long time ago, but I don't remember the name of the blog and what license they had, and inverse image search doesn't find them anymore. If you don't sue me, thank you, whoever you are!

## ที่มาและใบอนุญาต
แปลจากบทความภาษาอังกฤษ “Binary Search” โดย Sergey Slotin / Algorithmica เงื่อนไขการเผยแพร่ส่วนภาษาอังกฤษอยู่ระหว่างขอยืนยัน ดู [สถานะสิทธิ์และเครดิต](/rights/) — ต้นฉบับ: https://github.com/algorithmica-org/algorithmica/blob/master/content/english/hpc/data-structures/binary-search.md
