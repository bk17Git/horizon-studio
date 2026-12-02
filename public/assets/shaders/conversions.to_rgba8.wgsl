@binding(0) @group(0) var entryPointParams_original_0 : texture_2d<f32>;

@binding(1) @group(0) var entryPointParams_output_0 : texture_storage_2d<rgba8unorm, write>;

fn is_outside_texture_0( gid_0 : vec2<u32>,  original_0 : texture_2d<f32>) -> bool
{
    var w_0 : f32;
    var h_0 : f32;
    {var dim = textureDimensions((original_0));((w_0)) = f32(dim.x);((h_0)) = f32(dim.y);};
    var _S1 : bool;
    if(f32(gid_0.x) >= w_0)
    {
        _S1 = true;
    }
    else
    {
        _S1 = f32(gid_0.y) >= h_0;
    }
    return _S1;
}

@compute
@workgroup_size(16, 16, 1)
fn to_rgba8(@builtin(global_invocation_id) gid_1 : vec3<u32>)
{
    var gid_2 : vec2<u32> = gid_1.xy;
    if(is_outside_texture_0(gid_2, entryPointParams_original_0))
    {
        return;
    }
    var _S2 : vec3<i32> = vec3<i32>(vec3<u32>(gid_2, u32(0)));
    textureStore((entryPointParams_output_0), (gid_2), (saturate((textureLoad((entryPointParams_original_0), ((_S2)).xy, ((_S2)).z)))));
    return;
}

