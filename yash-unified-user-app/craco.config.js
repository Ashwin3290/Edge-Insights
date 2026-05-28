const { ModuleFederationPlugin } = require("webpack").container;
const deps = require("./package.json").dependencies;

module.exports = {
  jest: {
    configure: {
      transformIgnorePatterns: [
        "[\\\\/]node_modules[\\\\/](?!(axios)[\\\\/])"
      ],
      moduleNameMapper: {
        "^axios$": "<rootDir>/node_modules/axios/dist/node/axios.cjs",
        "^react-syntax-highlighter/dist/esm/(.*)$": "<rootDir>/node_modules/react-syntax-highlighter/dist/cjs/$1"
      }
    }
  },
  webpack: {
    configure: (webpackConfig) => {
      webpackConfig.output.publicPath = "auto";
      webpackConfig.plugins.push(
        new ModuleFederationPlugin({
          name: "host",
          shared: {
            react: {
              singleton: true,
              requiredVersion: deps.react,
            },
            "react-dom": {
              singleton: true,
              requiredVersion: deps["react-dom"],
            },
            "react-router-dom": {
              singleton: true,
              requiredVersion: deps["react-router-dom"],
            },
          },
        })
      );
      return webpackConfig;
    },
  },
  devServer: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: "all",
  },
};
