export type ReviewMode = 'general' | 'security' | 'performance' | 'clean'

export interface CodeSample {
  id: string
  label: string
  filename: string
  language: string
  mode: ReviewMode
  code: string
}

export const CODE_SAMPLES: CodeSample[] = [
  {
    id: 'py-logic',
    label: 'Python Bug',
    filename: 'average.py',
    language: 'python',
    mode: 'general',
    code: `def get_average(numbers):
    total = 0
    for n in numbers:
        total += n
    return total / len(numbers)
`,
  },
  {
    id: 'py-security',
    label: 'SQL Injection',
    filename: 'auth.py',
    language: 'python',
    mode: 'security',
    code: `import sqlite3

ADMIN_SECRET = "super_secret_123"

def login_user(conn, username, password):
    cursor = conn.cursor()
    query = f"SELECT * FROM users WHERE username = '{username}' AND password = '{password}'"
    cursor.execute(query)
    return cursor.fetchone()
`,
  },
  {
    id: 'py-dsa',
    label: 'DSA O(n²)',
    filename: 'duplicates.py',
    language: 'python',
    mode: 'performance',
    code: `def find_duplicates(nums):
    duplicates = []
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            if nums[i] == nums[j] and nums[i] not in duplicates:
                duplicates.append(nums[i])
    return duplicates
`,
  },
  {
    id: 'cpp-bounds',
    label: 'C++ Bounds Bug',
    filename: 'sum.cpp',
    language: 'cpp',
    mode: 'general',
    code: `#include <iostream>
using namespace std;

int arraySum(int arr[], int n) {
    int sum;
    for (int i = 0; i <= n; i++) {
        sum += arr[i];
    }
    return sum;
}
`,
  },
]