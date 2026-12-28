<script lang="ts" module>
  const paths = {
    plus: 'M12 5v14M5 12h14',
    camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7',
    sort: 'M7 4v16M4 17l3 3 3-3M14 10l3-7 3 7M15 7.5h4M14 14h6l-6 6h6',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
    crop: 'M7 2v15h15M2 7h15v15',
    cut: 'M4 3v4h16V3M4 21v-4h16v4M2 12h3M8 12h3M14 12h3M20 12h2',
    cutCol: 'M3 4h4v16H3M21 4h-4v16h4M12 2v3M12 8v3M12 14v3M12 20v2',
    template: 'M7 3h10v18l-5-4-5 4z',
    pencil: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
    rotate: 'M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7',
    flipH: 'M12 3v18M9 7v10H3zM15 7v10h6z',
    flipV: 'M3 12h18M7 9h10V3zM7 15h10v6z',
    x: 'M6 6l12 12M18 6L6 18',
    check: 'M4 12.5l5 5L20 6.5',
    back: 'M20 12H4M10 6l-6 6 6 6',
    grip: 'M5 9h14M5 12h14M5 15h14M10 5l2-2 2 2M10 19l2 2 2-2',
    download: 'M12 4v11M7 11l5 5 5-5M4 20h16',
    share: 'M18 2.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6M6 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M18 15.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6M8.7 10.6l6.6-3.7M8.7 13.4l6.6 3.7',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    minus: 'M5 12h14',
    fitWidth: 'M3 5v14M21 5v14M7 12h10M10 9l-3 3 3 3M14 9l3 3-3 3',
    fitAll: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
    images: 'M7 3h14v14H7zM17 21H3V7M7 14l4-4 3 3 2-2 5 5',
  }
  export type IconName = keyof typeof paths
</script>

<script lang="ts">
  let { name, size = 22 }: { name: IconName; size?: number } = $props()
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
