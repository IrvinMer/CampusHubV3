// Name: Kareem Ashouri
// COMP482 Project 2

import java.io.File;
import java.util.*;

public class Project2 {
    public static void main(String[] args) throws Exception {
        try (Scanner sc = new Scanner(new File("input.txt"))) {
            int n = sc.nextInt();
            long[] a = new long[n];
            for (int i = 0; i < n; i++) a[i] = sc.nextLong();

            long ans = solve(a);
            System.out.println(ans);
        }
    }

    private static long solve(long[] arr) {
        List<Long> seq = greedyArrangement(arr);

        // Step 2: improve via local 2-swap hill-climb using O(1) delta
        long best = loopyness(seq);
        boolean improved = true;
        int n = seq.size();
        while (improved) {
            improved = false;
            long bestGain = 0;
            int bi = -1, bj = -1;
            for (int i = 0; i < n; i++) {
                for (int j = i + 1; j < n; j++) {
                    long gain = deltaSwap(seq, i, j);
                    if (gain > bestGain) {
                        bestGain = gain; bi = i; bj = j;
                    }
                }
            }
            if (bestGain > 0) {
                // apply the best swap
                long tmp = seq.get(bi);
                seq.set(bi, seq.get(bj));
                seq.set(bj, tmp);
                best += bestGain;
                improved = true;
            }
        }
        return best;
    }

    // Greedy: at each step, pick either smallest or largest, place on left or right end,
    // choosing the option with the largest immediate increase. (No hard-coded cases.)
    private static List<Long> greedyArrangement(long[] arr) {
        Arrays.sort(arr);
        int lo = 0, hi = arr.length - 1;
        Deque<Long> d = new ArrayDeque<>();

        while (lo <= hi) {
            long bestDelta = Long.MIN_VALUE;
            boolean placeLeft = true;
            boolean takeHi = true;

            if (lo <= hi) {
                long x = arr[hi];
                long dl = deltaAdd(d, x, true);
                long dr = deltaAdd(d, x, false);
                if (dl > bestDelta) { bestDelta = dl; placeLeft = true;  takeHi = true; }
                if (dr > bestDelta) { bestDelta = dr; placeLeft = false; takeHi = true; }
            }
            if (lo <= hi) {
                long x = arr[lo];
                long dl = deltaAdd(d, x, true);
                long dr = deltaAdd(d, x, false);
                if (dl > bestDelta) { bestDelta = dl; placeLeft = true;  takeHi = false; }
                if (dr > bestDelta) { bestDelta = dr; placeLeft = false; takeHi = false; }
            }

            long x = takeHi ? arr[hi--] : arr[lo++];
            if (d.isEmpty()) d.add(x);
            else if (placeLeft) d.addFirst(x);
            else d.addLast(x);
        }

        return new ArrayList<>(d);
    }

    // Increase in loopyness if we add x to left/right end of current circular deque
    private static long deltaAdd(Deque<Long> d, long x, boolean toLeft) {
        int sz = d.size();
        if (sz == 0) return 0L;
        if (sz == 1) {
            long a = d.peekFirst();
            long diff = x - a;
            return 2L * diff * diff; // two identical edges in a 2-item circle
        }
        long L = d.peekFirst();
        long R = d.peekLast();
        long base = sq(L - R);
        if (toLeft)  return sq(x - L) + sq(x - R) - base;
        else         return sq(L - x) + sq(x - R) - base;
    }

    // O(1) delta for swapping positions i and j in the circular sequence
    private static long deltaSwap(List<Long> seq, int i, int j) {
        int n = seq.size();
        if (i == j) return 0;
        if (i > j) { int t = i; i = j; j = t; }

        int im1 = (i - 1 + n) % n, ip1 = (i + 1) % n;
        int jm1 = (j - 1 + n) % n, jp1 = (j + 1) % n;

        // Collect affected undirected edges as ordered pairs of indices
        // (we'll compute each once)
        int[][] edges = new int[][] {
            {im1, i}, {i, ip1}, {jm1, j}, {j, jp1}
        };

        long oldSum = 0, newSum = 0;
        long ai = seq.get(i), aj = seq.get(j);

        for (int[] e : edges) {
            int a = e[0], b = e[1];
            long va = seq.get(a), vb = seq.get(b);
            oldSum += sq(va - vb);

            // simulate swap: positions i and j exchange values
            if (a == i) va = aj;
            else if (a == j) va = ai;
            if (b == i) vb = aj;
            else if (b == j) vb = ai;

            newSum += sq(va - vb);
        }
        return newSum - oldSum;
    }

    private static long loopyness(List<Long> h) {
        int n = h.size();
        long s = 0L;
        for (int i = 0; i < n; i++) {
            long a = h.get(i);
            long b = h.get((i + 1) % n);
            s += sq(a - b);
        }
        return s;
    }

    private static long sq(long x) { return x * x; }
}
