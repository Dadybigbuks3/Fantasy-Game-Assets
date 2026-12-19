# Standalone smoke test; no imports or dependencies.

def add(left, right):
    return left + right


if __name__ == '__main__':
    assert add(2, 3) == 5
    print('Smoke test passed.')
