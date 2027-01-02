import { describe, expect, it } from 'vitest'
import { reversed } from './export'

describe('reversed sharing', () => {
  it('reverses the images but keeps the numbered names in place', async () => {
    const files = ['a', 'b', 'c'].map((x, i) => new File([x], 'img-' + (i + 1) + '.jpg', { type: 'image/jpeg' }))
    const out = reversed(files)
    expect(await Promise.all(out.map((f) => f.text()))).toEqual(['c', 'b', 'a'])
    expect(out.map((f) => f.name)).toEqual(['img-1.jpg', 'img-2.jpg', 'img-3.jpg'])
    expect(out.every((f) => f.type === 'image/jpeg')).toBe(true)
  })
})
