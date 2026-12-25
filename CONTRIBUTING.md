# Contributing

Bug reports and pull requests are welcome. For a new feature, please open an issue first.

```sh
npm install
npm run dev
```

Before you open a pull request:

```sh
npm run typecheck
npm test
npm run build
```

| Folder | |
| --- | --- |
| `src/core` | State and logic. Does not know any map or provider |
| `src/providers` | Geocoders |
| `src/maps` | Map libraries |
| `src/ui` | Search box |
| `src/react` | Component and hook for React |
| `demo` | Demo site |

- New providers need a test with a real response.
- The package has no runtime dependencies, and it should stay that way.
- Test by hand gently: public servers are shared.
