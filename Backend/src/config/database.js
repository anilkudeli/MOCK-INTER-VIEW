import mongoose from 'mongoose';

export class DatabaseManager {
  constructor(env, logger) {
    this.env = env;
    this.logger = logger;
    this.connections = new Map();
    this.uris = new Map();
    this.operatingMode = null;
    this.routedModels = new Map();
  }

  async connect(name, uri, options = {}) {
    if (!uri) throw new Error(`MongoDB URI is not configured for ${name}`);
    if (this.connections.has(name) && this.connections.get(name).readyState === 1) return this.connections.get(name);

    const connection = this.connections.get(name) || mongoose.createConnection();
    this.connections.set(name, connection);
    this.uris.set(name, uri);

    for (let attempt = 0; attempt <= (options.maxAttempts ?? 3); attempt += 1) {
      try {
        await connection.openUri(uri, { serverSelectionTimeoutMS: this.env.MONGODB_CONNECT_TIMEOUT_MS });
        this.logger.info({ connection: name }, 'MongoDB connection established');
        return connection;
      } catch (error) {
        this.logger.warn({ connection: name, attempt: attempt + 1, err: error.message }, 'MongoDB connection attempt failed');
        if (attempt === (options.maxAttempts ?? 3)) throw error;
        const delay = (options.baseDelayMs ?? 100) * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  get(name) { return this.connections.get(name) ?? null; }

  setOperatingMode(operatingMode) { this.operatingMode = operatingMode; }

  selectConnection() {
    const mode = this.operatingMode?.mode() || this.env.APP_MODE;
    if (mode === 'offline') return this.get('local') ?? this.get('default');
    if (mode === 'online') return this.get('cloud') ?? this.get('default');
    return this.get('local') ?? this.get('cloud') ?? this.get('default') ?? null;
  }

  modelConnection() {
    const manager = this;
    return {
      get models() {
        return new Proxy({}, {
          get(_target, name) {
            if (manager.routedModels.has(name)) return manager.routedModels.get(name);
            return manager.selectConnection()?.models?.[name];
          }
        });
      },
      model(name, schema) {
        const available = [...manager.connections.values()].filter((connection) => connection.readyState === 1);
        const models = available.map((connection) => {
          if (connection.models[name]) return connection.models[name];
          return connection.model(name, schema);
        });
        if (!models.length) throw new Error('No active MongoDB connection is available for model registration');
        if (!manager.routedModels.has(name)) {
          const routeModel = () => {
            const selected = manager.selectConnection();
            if (!selected) throw new Error('No MongoDB connection is available for the current operating mode');
            let model = selected.models[name];
            if (!model) model = selected.model(name, schema);
            return model;
          };
          manager.routedModels.set(name, new Proxy(models[0], {
            get(_target, property) {
              const model = routeModel();
              const value = Reflect.get(model, property, model);
              return typeof value === 'function' ? value.bind(model) : value;
            },
            apply(_target, thisArg, args) { return Reflect.apply(routeModel(), thisArg, args); },
            construct(_target, args, newTarget) { return Reflect.construct(routeModel(), args, newTarget); }
          }));
        }
        return manager.routedModels.get(name);
      }
    };
  }

  status() {
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    const result = {};
    for (const [name, connection] of this.connections) {
      result[name] = { status: states[connection.readyState] ?? 'unknown', readyState: connection.readyState };
    }
    return result;
  }

  async disconnect() {
    for (const [name, connection] of this.connections) {
      await connection.close().catch((error) => this.logger.error({ connection: name, err: error }, 'MongoDB disconnect failed'));
    }
  }
}

export async function connectConfiguredDatabases(database, env) {
  if (env.APP_MODE !== 'online') {
    const localUri = env.LOCAL_MONGODB_URI || (env.APP_MODE === 'offline' || !env.CLOUD_MONGODB_URI ? env.MONGODB_URI : null);
    if (localUri) {
      await database.connect('local', localUri).catch((error) => {
        if (env.APP_MODE === 'offline' || (env.NODE_ENV === 'test' && !env.CLOUD_MONGODB_URI)) throw error;
        database.logger.warn({ err: error }, 'Local MongoDB unavailable');
      });
    }
  }
  if (env.APP_MODE !== 'offline') {
    const cloudUri = env.CLOUD_MONGODB_URI || (env.APP_MODE === 'online' ? env.MONGODB_URI : null);
    if (cloudUri) {
      await database.connect('cloud', cloudUri, { maxAttempts: env.APP_MODE === 'auto' ? 0 : undefined }).catch((error) => {
        if (env.APP_MODE === 'online' || (env.NODE_ENV === 'test' && !env.LOCAL_MONGODB_URI)) throw error;
        database.logger.warn({ err: error }, 'Cloud MongoDB unavailable');
      });
    }
  }
}
