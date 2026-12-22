export const theme = {
  colors: {
    background: '#091725', surface: '#172d40', surfaceRaised: '#20384a',
    border: '#385063', text: '#f2f7fb', muted: '#a4b7c5',
    mint: '#9af0bf', lime: '#d8ffae', cream: '#f7f7f2', coral: '#ffb09b',
    lost: '#f3d991', found: '#a8efbf', resolved: '#c2d0d5',
    error: '#ffc4b7', ink: '#102d31',
  },
  space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
  radius: { sm: 10, md: 16, lg: 24, pill: 999 },
  type: { caption: 12, body: 16, title: 28, hero: 40 },
  shadow: { shadowColor: '#000000', shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
} as const;
